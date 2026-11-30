function normalizeIp(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/^::ffff:/, "");
}

export function onRequestGet({ request, env }) {
    const clientIp = normalizeIp(request.headers.get("CF-Connecting-IP"));
    const allowedIp = normalizeIp(env.MEMBER_LOGIN_ALLOWED_IP);
    const allowed = Boolean(clientIp && allowedIp && clientIp === allowedIp);

    return Response.json(
        { allowed },
        {
            headers: {
                "Cache-Control": "no-store, private",
                "Content-Type": "application/json; charset=utf-8"
            }
        }
    );
}
