import { connect } from "cloudflare:sockets";
import { authorizeAdmin, getConfig, respond } from "./member-profiles.js";

const SMTP_USER = "wjdcnd70@naver.com";
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const attempts = new Map();

function encodeBase64(value) {
    let binary = "";
    for (const byte of encoder.encode(value)) binary += String.fromCharCode(byte);
    return btoa(binary);
}

function createSmtpReader(socket) {
    let buffer = "";
    let reader = socket.readable.getReader();
    let writer = socket.writable.getWriter();

    async function readResponse() {
        const lines = [];
        let code = 0;
        while (true) {
            while (!buffer.includes("\r\n")) {
                const { value, done } = await reader.read();
                if (done) throw new Error("SMTP 연결이 종료되었습니다.");
                buffer += decoder.decode(value, { stream: true });
            }
            const end = buffer.indexOf("\r\n");
            const line = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const match = line.match(/^(\d{3})([ -])(.*)$/);
            if (!match) throw new Error("SMTP 응답 형식이 올바르지 않습니다.");
            code = Number(match[1]);
            lines.push(match[3]);
            if (match[2] === " ") return { code, lines };
        }
    }

    async function command(value, allowedCodes) {
        await writer.write(encoder.encode(`${value}\r\n`));
        const result = await readResponse();
        if (!allowedCodes.includes(result.code)) {
            const error = new Error(`SMTP 명령 실패 (${result.code})`);
            error.smtpCode = result.code;
            throw error;
        }
        return result;
    }

    return {
        readResponse,
        command,
        async startTls() {
            writer.releaseLock();
            reader.releaseLock();
            socket = socket.startTls();
            buffer = "";
            reader = socket.readable.getReader();
            writer = socket.writable.getWriter();
        },
        async close() {
            try { await socket.close(); } catch { /* 이미 닫힌 연결 */ }
        }
    };
}

async function verifyNaverSmtpPassword(password) {
    let socket = connect({ hostname: "smtp.naver.com", port: 587 }, { secureTransport: "starttls" });
    let smtp;
    try {
        await socket.opened;
        smtp = createSmtpReader(socket);
        const greeting = await smtp.readResponse();
        if (greeting.code !== 220) throw new Error(`SMTP 서버 인사 실패 (${greeting.code})`);
        await smtp.command("EHLO polalab.org", [250]);
        await smtp.command("STARTTLS", [220]);
        await smtp.startTls();
        await smtp.command("EHLO polalab.org", [250]);
        await smtp.command("AUTH LOGIN", [334]);
        await smtp.command(encodeBase64(SMTP_USER), [334]);
        await smtp.command(encodeBase64(password), [235]);
        try { await smtp.command("QUIT", [221]); } catch { /* 인증 결과를 우선 반환 */ }
        return { ok: true };
    } catch (error) {
        return { ok: false, code: Number(error?.smtpCode) || null };
    } finally {
        if (smtp) await smtp.close();
        else try { await socket.close(); } catch { /* 연결되지 않음 */ }
    }
}

export async function onRequestPost({ request, env }) {
    const origin = request.headers.get("Origin");
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
        return respond({ error: "같은 사이트에서만 요청할 수 있습니다." }, 403);
    }

    const config = getConfig(env);
    if (!config) return respond({ error: "관리자 인증 설정을 확인할 수 없습니다." }, 503);
    const auth = await authorizeAdmin(request, config);
    if (auth.error) return auth.error;

    const now = Date.now();
    const lastAttempt = attempts.get(auth.user.id) || 0;
    if (now - lastAttempt < 15000) {
        return respond({ error: "잠시 기다린 뒤 다시 점검해 주세요." }, 429);
    }
    attempts.set(auth.user.id, now);

    let body;
    try {
        const raw = await request.text();
        if (raw.length > 2048) return respond({ error: "요청 내용을 확인해 주세요." }, 413);
        body = JSON.parse(raw);
    } catch {
        return respond({ error: "앱 비밀번호를 입력해 주세요." }, 400);
    }
    const password = String(body?.password || "").trim();
    if (!password || password.length > 256) {
        return respond({ error: "앱 비밀번호를 확인해 주세요." }, 400);
    }

    const result = await verifyNaverSmtpPassword(password);
    if (result.ok) return respond({ authenticated: true, message: "SMTP 인증에 성공했습니다. 메일은 발송하지 않았습니다." });
    if (result.code === 535) {
        return respond({ authenticated: false, message: "네이버가 계정 또는 앱 비밀번호를 거부했습니다(535)." });
    }
    return respond({ authenticated: false, message: result.code
        ? `SMTP 인증 단계에서 응답 코드 ${result.code}가 왔습니다.`
        : "SMTP 서버 연결 또는 인증 과정에서 오류가 발생했습니다." });
}
