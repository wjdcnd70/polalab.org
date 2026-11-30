function normalizeIp(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/^::ffff:/, "");
}

export function onRequestGet({ request, env }) {
    const clientIp = normalizeIp(request.headers.get("CF-Connecting-IP"));
    const allowedIps = String(env.MEMBER_LOGIN_ALLOWED_IP || "")
        .split(/[\s,]+/)
        .map(normalizeIp)
        .filter(Boolean);
    const allowed = Boolean(clientIp && allowedIps.includes(clientIp));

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
