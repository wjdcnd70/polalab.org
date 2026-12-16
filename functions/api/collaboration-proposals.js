import { connect } from "cloudflare:sockets";

// 개발 단계의 제안 메일은 내부 확인용 주소로 전달합니다.
const 발신주소 = "wjdcnd70@naver.com";
const SMTP사용자명 = "wjdcnd70@naver.com";
const 받는사람 = "chjeong@dlive.kr";
const 입력한도 = { name: 80, role: 100, organization: 160, email: 254, phone: 40, message: 5000 };

function 응답보내기(내용, 상태코드 = 200) {
    return Response.json(내용, { status: 상태코드, headers: { "Cache-Control": "no-store, private" } });
}

function 입력정리(값, 제한) {
    return String(값 || "").trim().slice(0, 제한);
}

function base64(값) {
    const 바이트 = new TextEncoder().encode(값);
    let 이진문자열 = "";
    for (const 바이트값 of 바이트) 이진문자열 += String.fromCharCode(바이트값);
    return btoa(이진문자열);
}

function base64본문(값) {
    const 인코딩값 = base64(값);
    return 인코딩값.match(/.{1,76}/g)?.join("\r\n") || "";
}

function smtp본문읽기(소켓) {
    let 읽기버퍼 = "";
    let 읽기기 = 소켓.readable.getReader();
    const 인코더 = new TextEncoder();
    const 디코더 = new TextDecoder();
    let 쓰기기 = 소켓.writable.getWriter();

    async function 한줄읽기() {
        while (true) {
            const 줄끝 = 읽기버퍼.indexOf("\r\n");
            if (줄끝 !== -1) {
                const 줄 = 읽기버퍼.slice(0, 줄끝);
                읽기버퍼 = 읽기버퍼.slice(줄끝 + 2);
                return 줄;
            }
            const { value, done } = await 읽기기.read();
            if (done) throw new Error("SMTP 연결이 종료되었습니다.");
            읽기버퍼 += 디코더.decode(value, { stream: true });
        }
    }

    async function 응답읽기() {
        const 줄들 = [];
        let 코드 = 0;
        while (true) {
            const 줄 = await 한줄읽기();
            const 일치 = 줄.match(/^(\d{3})([ -])(.*)$/);
            if (!일치) throw new Error("SMTP 응답 형식이 올바르지 않습니다.");
            코드 = Number(일치[1]);
            줄들.push(일치[3]);
            if (일치[2] === " ") return { code: 코드, lines: 줄들 };
        }
    }

    async function 쓰기(값) {
        await 쓰기기.write(인코더.encode(값));
    }

    async function 명령(값, 허용코드) {
        await 쓰기(`${값}\r\n`);
        const 결과 = await 응답읽기();
        if (!허용코드.includes(결과.code)) throw new Error(`SMTP 명령 실패 (${결과.code})`);
        return 결과;
    }

    return {
        응답읽기,
        명령,
        쓰기,
        async startTls() {
            쓰기기.releaseLock();
            읽기기.releaseLock();
            소켓 = 소켓.startTls();
            읽기버퍼 = "";
            읽기기 = 소켓.readable.getReader();
            쓰기기 = 소켓.writable.getWriter();
        },
        async 본문전송(값) {
            await 쓰기기.write(인코더.encode(값));
        },
        async 종료() {
            try { await 소켓.close(); } catch { /* 이미 닫힌 연결 */ }
        }
    };
}

async function 네이버메일보내기(앱비밀번호, 제목, 본문, 회신주소) {
    let 현재단계 = "SMTP 연결";
    let 소켓 = connect({ hostname: "smtp.naver.com", port: 587 }, { secureTransport: "starttls" });
    let 연결;
    try {
        await 소켓.opened;
        연결 = smtp본문읽기(소켓);
        const 인사응답 = await 연결.응답읽기();
        if (인사응답.code !== 220) throw new Error(`SMTP 서버 인사 실패 (${인사응답.code})`);
        현재단계 = "서버 인사";
        await 연결.명령("EHLO polalab.org", [250]);
        현재단계 = "STARTTLS 협상";
        await 연결.명령("STARTTLS", [220]);
        await 연결.startTls();
        현재단계 = "TLS 이후 서버 인사";
        await 연결.명령("EHLO polalab.org", [250]);
        현재단계 = "SMTP 로그인 시작";
        await 연결.명령("AUTH LOGIN", [334]);
        현재단계 = "SMTP 계정 인증";
        await 연결.명령(base64(SMTP사용자명), [334]);
        현재단계 = "SMTP 앱 비밀번호 인증";
        await 연결.명령(base64(앱비밀번호), [235]);
        현재단계 = "발신 주소 승인";
        await 연결.명령(`MAIL FROM:<${발신주소}>`, [250]);
        현재단계 = "수신 주소 승인";
        await 연결.명령(`RCPT TO:<${받는사람}>`, [250, 251]);
        현재단계 = "메일 본문 전송 시작";
        await 연결.명령("DATA", [354]);

        const 메시지 = [
            `From: <${발신주소}>`,
            `To: <${받는사람}>`,
            `Reply-To: ${회신주소}`,
            `Subject: =?UTF-8?B?${base64(제목)}?=`,
            "MIME-Version: 1.0",
            "Content-Type: text/plain; charset=UTF-8",
            "Content-Transfer-Encoding: base64",
            "",
            base64본문(본문),
            ".",
            ""
        ].join("\r\n");
        await 연결.본문전송(메시지);
        await 연결.응답읽기().then(결과 => {
            if (결과.code !== 250) throw new Error(`SMTP 본문 전송 실패 (${결과.code})`);
        });
        현재단계 = "SMTP 연결 종료";
        await 연결.명령("QUIT", [221]);
    } catch (오류) {
        console.error("[공동연구 제안] SMTP 발송 실패", {
            단계: 현재단계,
            오류종류: 오류 instanceof Error ? 오류.name : "알 수 없음",
            오류내용: 오류 instanceof Error ? 오류.message : "알 수 없는 SMTP 오류"
        });
        throw 오류;
    } finally {
        if (연결) await 연결.종료();
        else try { await 소켓.close(); } catch { /* 연결되지 않음 */ }
    }
}

export async function onRequestPost({ request: 요청, env: 환경 }) {
    const 출처 = 요청.headers.get("Origin");
    if (출처 && new URL(출처).origin !== new URL(요청.url).origin) {
        return 응답보내기({ error: "요청을 확인할 수 없습니다." }, 403);
    }

    let 제출내용;
    try {
        제출내용 = await 요청.json();
    } catch {
        return 응답보내기({ error: "입력 내용을 확인해 주세요." }, 400);
    }

    if (입력정리(제출내용.website, 200)) return 응답보내기({ sent: true });
    const 제안내용 = Object.fromEntries(Object.entries(입력한도).map(([항목, 제한]) => [항목, 입력정리(제출내용[항목], 제한)]));
    if (Object.keys(입력한도).some(항목 => !제안내용[항목])) {
        return 응답보내기({ error: "모든 항목을 입력해 주세요." }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(제안내용.email)) {
        return 응답보내기({ error: "올바른 이메일 주소를 입력해 주세요." }, 400);
    }

    const 앱비밀번호 = 환경.NAVER_APP_PASSWORD;
    if (!앱비밀번호) {
        return 응답보내기({ error: "네이버 메일 발송 설정을 준비 중입니다. 잠시 후 다시 시도해 주세요." }, 503);
    }

    const 메일본문 = [
        "공동연구 제안이 접수되었습니다.",
        "",
        `이름: ${제안내용.name}`,
        `직책: ${제안내용.role}`,
        `소속 기관·기업명: ${제안내용.organization}`,
        `이메일: ${제안내용.email}`,
        `연락처: ${제안내용.phone}`,
        "",
        "문의 내용:",
        제안내용.message
    ].join("\n");

    try {
        await 네이버메일보내기(
            앱비밀번호,
            `[공동연구 제안] ${제안내용.organization} ${제안내용.name}`,
            메일본문,
            제안내용.email
        );
        return 응답보내기({ sent: true });
    } catch {
        return 응답보내기({ error: "메일 전송에 실패했습니다. 잠시 후 다시 시도해 주세요." }, 502);
    }
}
