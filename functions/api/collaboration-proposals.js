// 개발 기간에는 제안 메일을 내부 확인용 주소로 받고, 공개 전 운영 주소로 되돌립니다.
const 받는사람 = "chjeong@dlive.kr";
const 입력한도 = { name: 80, role: 100, organization: 160, email: 254, phone: 40, message: 5000 };

function 응답보내기(내용, 상태코드 = 200) {
    return Response.json(내용, { status: 상태코드, headers: { "Cache-Control": "no-store, private" } });
}

function 입력정리(값, 제한) {
    return String(값 || "").trim().slice(0, 제한);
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

    const 발송키 = 환경.RESEND_API_KEY;
    const 발신주소 = 환경.RESEND_FROM_EMAIL;
    if (!발송키 || !발신주소) {
        return 응답보내기({ error: "메일 발송 설정을 준비 중입니다. 연구소 이메일로 문의해 주세요." }, 503);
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
        const 메일응답 = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${발송키}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                from: 발신주소,
                to: [받는사람],
                reply_to: 제안내용.email,
                subject: `[공동연구 제안] ${제안내용.organization} ${제안내용.name}`,
                text: 메일본문
            })
        });
        if (!메일응답.ok) {
            return 응답보내기({ error: "메일 전송에 실패했습니다. 잠시 후 다시 시도해 주세요." }, 502);
        }
        return 응답보내기({ sent: true });
    } catch {
        return 응답보내기({ error: "메일 서버와 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 502);
    }
}
