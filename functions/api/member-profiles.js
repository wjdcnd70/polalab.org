const DEFAULT_PHOTO = "/images/default-member.svg";
const 권한설정관리자이메일 = "wjdcnd70@naver.com";

export function respond(body, status = 200) {
    return Response.json(body, {
        status,
        headers: { "Cache-Control": "no-store, private" }
    });
}

export function getConfig(env) {
    const url = String(env.SUPABASE_URL || "").replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
    return url && key ? { url, key } : null;
}

async function supabaseRequest(config, path, options = {}) {
    const response = await fetch(`${config.url}${path}`, {
        method: options.method || "GET",
        headers: {
            apikey: config.key,
            Authorization: `Bearer ${options.token || config.key}`,
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.prefer ? { Prefer: options.prefer } : {})
        },
        ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    return { response, data };
}

export async function authorizeAdmin(request, config) {
    const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return { error: respond({ error: "로그인이 필요합니다." }, 401) };

    const { response: userResponse, data: user } = await supabaseRequest(config, "/auth/v1/user", { token });
    if (!userResponse.ok || !user?.id) return { error: respond({ error: "로그인 세션이 유효하지 않습니다." }, 401) };

    const query = new URLSearchParams({ user_id: `eq.${user.id}`, is_admin: "eq.true", select: "user_id" });
    const { response, data } = await supabaseRequest(config, `/rest/v1/member_access?${query}`);
    if (!response.ok) {
        const reason = [data?.code, data?.message].filter(Boolean).join(" · ") || `HTTP ${response.status}`;
        return { error: respond({ error: `관리자 권한을 확인하지 못했습니다. Supabase 응답: ${reason}` }, 500) };
    }
    if (!data?.length) return { error: respond({ error: "관리자만 구성원 목록을 관리할 수 있습니다." }, 403) };
    return { user, token };
}

function canManageAdminRoles(user) {
    return user?.email?.trim().toLowerCase() === 권한설정관리자이메일;
}

async function listUsers(config) {
    const users = [];
    for (let page = 1; page <= 10; page += 1) {
        const query = new URLSearchParams({ page: String(page), per_page: "1000" });
        const { response, data } = await supabaseRequest(config, `/auth/v1/admin/users?${query}`);
        if (!response.ok) throw new Error(data?.message || "계정 목록을 불러오지 못했습니다.");
        const batch = data?.users || [];
        users.push(...batch);
        if (batch.length < 1000) break;
    }
    return users;
}

async function getProfiles(config) {
    const { response: profileResponse, data: profiles } = await supabaseRequest(
        config,
        "/rest/v1/members?select=id,name,role,photo_url,career_items,sort_order&order=sort_order.asc"
    );
    if (!profileResponse.ok) throw new Error(profiles?.message || "프로필 목록을 불러오지 못했습니다.");

    const { response: accessResponse, data: accessRows } = await supabaseRequest(
        config,
        "/rest/v1/member_access?select=user_id,member_id&member_id=not.is.null"
    );
    if (!accessResponse.ok) throw new Error(accessRows?.message || "구성원 계정 연결을 확인하지 못했습니다.");

    const { response: contactResponse, data: contactRows } = await supabaseRequest(
        config,
        "/rest/v1/member_contacts?select=member_id,email"
    );
    if (!contactResponse.ok) throw new Error(contactRows?.message || "구성원 연락처를 확인하지 못했습니다.");

    const users = await listUsers(config);
    const emailByUser = new Map(users.map(user => [user.id, user.email || ""]));
    const accessByMember = new Map((accessRows || []).map(row => [row.member_id, row]));
    const contactByMember = new Map((contactRows || []).map(row => [row.member_id, row.email || ""]));
    return (profiles || []).map(profile => {
        const accountEmail = emailByUser.get(accessByMember.get(profile.id)?.user_id) || "";
        const email = accountEmail || contactByMember.get(profile.id) || "";
        return {
            ...profile,
            email: email || "example@domain.com",
            email_is_placeholder: !email,
            is_admin: accessByMember.get(profile.id)?.is_admin === true
        };
    });
}

async function createProfile(config, body) {
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return respond({ error: "이름과 올바른 이메일을 입력해 주세요." }, 400);
    }

    const duplicateQuery = new URLSearchParams({ email: `eq.${email}`, select: "member_id", limit: "1" });
    const { response: duplicateResponse, data: duplicateRows } = await supabaseRequest(
        config,
        `/rest/v1/member_contacts?${duplicateQuery}`
    );
    if (!duplicateResponse.ok) return respond({ error: "기존 구성원 이메일을 확인하지 못했습니다." }, 500);
    if (duplicateRows?.length) return respond({ error: "이미 다른 구성원 프로필에서 사용하는 이메일입니다." }, 409);

    const { response: sortResponse, data: sortRows } = await supabaseRequest(
        config,
        "/rest/v1/members?select=sort_order&order=sort_order.desc&limit=1"
    );
    if (!sortResponse.ok) return respond({ error: "새 프로필 순서를 확인하지 못했습니다." }, 500);

    const profile = {
        id: crypto.randomUUID(),
        name,
        role: String(body.role || "").trim(),
        photo_url: DEFAULT_PHOTO,
        career_items: Array.isArray(body.career_items) ? body.career_items : [],
        sort_order: Number(sortRows?.[0]?.sort_order || 0) + 1
    };

    let existingUser = null;
    let existingAccess = null;
    try {
        existingUser = (await listUsers(config)).find(user => user.email?.toLowerCase() === email) || null;
        if (existingUser) {
            const userQuery = new URLSearchParams({ user_id: `eq.${existingUser.id}`, select: "user_id,member_id,is_admin" });
            const { response, data } = await supabaseRequest(config, `/rest/v1/member_access?${userQuery}`);
            if (!response.ok) throw new Error("기존 계정 권한을 확인하지 못했습니다.");
            existingAccess = data?.[0] || null;
            if (existingAccess?.member_id) throw new Error("이 이메일은 이미 다른 구성원 프로필에 연결되어 있습니다.");
        }
    } catch (error) {
        return respond({ error: error.message }, 400);
    }

    const { response: profileResponse, data: profileData } = await supabaseRequest(config, "/rest/v1/members", {
        method: "POST",
        body: profile,
        prefer: "return=representation"
    });
    if (!profileResponse.ok) {
        return respond({ error: profileData?.message || "프로필을 생성하지 못했습니다." }, 500);
    }

    const { response: contactResponse, data: contactData } = await supabaseRequest(config, "/rest/v1/member_contacts", {
        method: "POST",
        body: { member_id: profile.id, email },
        prefer: "return=minimal"
    });
    if (!contactResponse.ok) {
        await supabaseRequest(config, `/rest/v1/members?id=eq.${encodeURIComponent(profile.id)}`, { method: "DELETE" });
        return respond({ error: contactData?.message || "구성원 이메일을 저장하지 못했습니다." }, 500);
    }

    let linked = false;
    if (existingUser) {
        const accessPath = existingAccess
            ? `/rest/v1/member_access?user_id=eq.${encodeURIComponent(existingUser.id)}`
            : "/rest/v1/member_access";
        const { response: accessResponse, data: accessData } = await supabaseRequest(config, accessPath, {
            method: existingAccess ? "PATCH" : "POST",
            body: { user_id: existingUser.id, member_id: profile.id, is_admin: existingAccess?.is_admin === true },
            prefer: "return=minimal"
        });
        if (!accessResponse.ok) {
            await supabaseRequest(config, `/rest/v1/member_contacts?member_id=eq.${encodeURIComponent(profile.id)}`, { method: "DELETE" });
            await supabaseRequest(config, `/rest/v1/members?id=eq.${encodeURIComponent(profile.id)}`, { method: "DELETE" });
            return respond({ error: accessData?.message || "기존 구성원 계정을 연결하지 못했습니다." }, 500);
        }
        linked = true;
    }

    return respond({
        profile: { ...profile, email, is_admin: existingAccess?.is_admin === true },
        invited: false,
        linked
    }, 201);
}

export async function onRequest({ request, env }) {
    const config = getConfig(env);
    if (!config) return respond({ error: "Cloudflare에 Supabase 서버 비밀키 설정이 필요합니다." }, 503);

    const auth = await authorizeAdmin(request, config);
    if (auth.error) return auth.error;

    try {
        if (request.method === "GET") return respond({ profiles: await getProfiles(config) });
        if (request.method === "POST") return createProfile(config, await request.json());

        const body = await request.json();
        const id = String(body.id || "");
        if (!id) return respond({ error: "프로필 ID가 필요합니다." }, 400);
        if (request.method === "PATCH") {
            const email = String(body.email || "").trim().toLowerCase();
            const nextIsAdmin = body.is_admin === true;
            if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return respond({ error: "올바른 이메일을 입력해 주세요." }, 400);
            }
            const query = new URLSearchParams({ member_id: `eq.${id}`, select: "user_id,is_admin" });
            const { response: accessResponse, data: accessRows } = await supabaseRequest(config, `/rest/v1/member_access?${query}`);
            if (!accessResponse.ok) return respond({ error: "프로필의 로그인 계정을 확인하지 못했습니다." }, 500);

            let linkedAccount = accessRows?.[0] || null;
            if (!linkedAccount && !email) return respond({ error: "계정을 연결하려면 이메일을 입력해 주세요." }, 400);
            if (linkedAccount && !canManageAdminRoles(auth.user)
                && nextIsAdmin !== (linkedAccount.is_admin === true)) {
                return respond({ error: "어드민 권한 설정은 지정된 계정에서만 변경할 수 있습니다." }, 403);
            }

            if (email) {
                const duplicateQuery = new URLSearchParams({ email: `eq.${email}`, select: "member_id", limit: "2" });
                const { response: duplicateResponse, data: duplicateRows } = await supabaseRequest(
                    config,
                    `/rest/v1/member_contacts?${duplicateQuery}`
                );
                if (!duplicateResponse.ok) return respond({ error: "기존 구성원 이메일을 확인하지 못했습니다." }, 500);
                if ((duplicateRows || []).some(row => row.member_id !== id)) {
                    return respond({ error: "이미 다른 구성원 프로필에서 사용하는 이메일입니다." }, 409);
                }
            }

            const users = email ? await listUsers(config) : [];
            const matchingUser = users.find(user => user.email?.toLowerCase() === email) || null;
            if (matchingUser && linkedAccount && matchingUser.id !== linkedAccount.user_id) {
                return respond({ error: "이미 다른 로그인 계정에서 사용하는 이메일입니다." }, 409);
            }

            if (linkedAccount?.user_id === auth.user.id && linkedAccount.is_admin && !nextIsAdmin) {
                return respond({ error: "현재 로그인한 어드민 권한은 프로필 관리 화면에서 직접 회수할 수 없습니다." }, 409);
            }

            if (linkedAccount?.is_admin && !nextIsAdmin) {
                const { response: adminsResponse, data: admins } = await supabaseRequest(
                    config,
                    "/rest/v1/member_access?is_admin=eq.true&select=user_id"
                );
                if (!adminsResponse.ok) return respond({ error: "관리자 수를 확인하지 못했습니다." }, 500);
                if ((admins || []).length <= 1) return respond({ error: "마지막 어드민 권한은 회수할 수 없습니다." }, 409);
            }

            if (body.validate_only === true) {
                if (!linkedAccount && matchingUser) {
                    const userQuery = new URLSearchParams({ user_id: `eq.${matchingUser.id}`, select: "user_id,member_id,is_admin" });
                    const { response: userAccessResponse, data: userAccessRows } = await supabaseRequest(
                        config,
                        `/rest/v1/member_access?${userQuery}`
                    );
                    if (!userAccessResponse.ok) return respond({ error: "기존 계정 권한을 확인하지 못했습니다." }, 500);
                    if (userAccessRows?.[0]?.member_id && userAccessRows[0].member_id !== id) {
                        return respond({ error: "이 이메일은 이미 다른 구성원 프로필에 연결되어 있습니다." }, 409);
                    }
                    if (!canManageAdminRoles(auth.user)
                        && nextIsAdmin !== (userAccessRows?.[0]?.is_admin === true)) {
                        return respond({ error: "어드민 권한 설정은 지정된 계정에서만 변경할 수 있습니다." }, 403);
                    }
                }
                if (!linkedAccount && nextIsAdmin && !matchingUser) {
                    return respond({ error: "로그인 계정이 없는 구성원에게는 어드민 권한을 줄 수 없습니다. 계정을 먼저 연결해 주세요." }, 409);
                }
                return respond({ ok: true });
            }

            if (linkedAccount) {
                if (email) {
                    const currentUser = users.find(user => user.id === linkedAccount.user_id);
                    if (!currentUser) return respond({ error: "현재 로그인 이메일을 확인하지 못했습니다." }, 500);
                    if (currentUser.email?.toLowerCase() !== email) {
                        const { response, data } = await supabaseRequest(
                            config,
                            `/auth/v1/admin/users/${linkedAccount.user_id}`,
                            { method: "PUT", body: { email } }
                        );
                        if (!response.ok) return respond({ error: data?.message || "로그인 이메일을 변경하지 못했습니다." }, 400);
                    }
                }
                const { response, data } = await supabaseRequest(
                    config,
                    `/rest/v1/member_access?user_id=eq.${encodeURIComponent(linkedAccount.user_id)}`,
                    { method: "PATCH", body: { is_admin: nextIsAdmin }, prefer: "return=minimal" }
                );
                if (!response.ok) return respond({ error: data?.message || "어드민 권한을 변경하지 못했습니다." }, 500);
                return respond({ ok: true, email, is_admin: nextIsAdmin });
            }

            if (!email) return respond({ error: "계정을 연결하려면 실제 이메일 주소를 입력해 주세요." }, 400);
            if (matchingUser) {
                const userQuery = new URLSearchParams({ user_id: `eq.${matchingUser.id}`, select: "user_id,member_id,is_admin" });
                const { response: userAccessResponse, data: userAccessRows } = await supabaseRequest(
                    config,
                    `/rest/v1/member_access?${userQuery}`
                );
                if (!userAccessResponse.ok) return respond({ error: "기존 계정 권한을 확인하지 못했습니다." }, 500);
                const existingAccess = userAccessRows?.[0] || null;
                if (existingAccess?.member_id && existingAccess.member_id !== id) {
                    return respond({ error: "이 이메일은 이미 다른 구성원 프로필에 연결되어 있습니다." }, 409);
                }
                const resultingAdminRole = nextIsAdmin || existingAccess?.is_admin === true;
                if (!canManageAdminRoles(auth.user)
                    && resultingAdminRole !== (existingAccess?.is_admin === true)) {
                    return respond({ error: "어드민 권한 설정은 지정된 계정에서만 변경할 수 있습니다." }, 403);
                }
                if (existingAccess) {
                    const { response, data } = await supabaseRequest(
                        config,
                        `/rest/v1/member_access?user_id=eq.${encodeURIComponent(matchingUser.id)}`,
                        {
                            method: "PATCH",
                            body: { member_id: id, is_admin: resultingAdminRole },
                            prefer: "return=minimal"
                        }
                    );
                    if (!response.ok) return respond({ error: data?.message || "기존 계정을 프로필에 연결하지 못했습니다." }, 500);
                } else {
                    const { response, data } = await supabaseRequest(config, "/rest/v1/member_access", {
                        method: "POST",
                        body: { user_id: matchingUser.id, member_id: id, is_admin: resultingAdminRole },
                        prefer: "return=minimal"
                    });
                    if (!response.ok) return respond({ error: data?.message || "기존 계정을 프로필에 연결하지 못했습니다." }, 500);
                }
                return respond({ ok: true, email, is_admin: resultingAdminRole, linked: true });
            }

            if (nextIsAdmin) {
                return respond({ error: "로그인 계정이 없는 구성원에게는 어드민 권한을 줄 수 없습니다. 계정을 먼저 연결해 주세요." }, 409);
            }

            const { response: contactResponse, data: contactData } = await supabaseRequest(
                config,
                "/rest/v1/member_contacts?on_conflict=member_id",
                {
                    method: "POST",
                    body: { member_id: id, email },
                    prefer: "resolution=merge-duplicates,return=minimal"
                }
            );
            if (!contactResponse.ok) return respond({ error: contactData?.message || "구성원 이메일을 저장하지 못했습니다." }, 500);
            return respond({ ok: true, email, is_admin: nextIsAdmin, invited: false, linked: false });
        }

        if (request.method === "DELETE") {
            const memberQuery = new URLSearchParams({ member_id: `eq.${id}`, select: "user_id,is_admin" });
            const { response: accessResponse, data: accessRows } = await supabaseRequest(config, `/rest/v1/member_access?${memberQuery}`);
            if (!accessResponse.ok) return respond({ error: "프로필 권한을 확인하지 못했습니다." }, 500);
            if (accessRows?.[0]?.user_id === auth.user.id) {
                return respond({ error: "현재 로그인한 계정의 구성원 프로필은 삭제할 수 없습니다. 다른 관리자 계정으로 로그인해 주세요." }, 409);
            }
            if (accessRows?.[0]?.is_admin) {
                return respond({ error: "어드민 권한이 있는 구성원은 삭제할 수 없습니다. 어드민 권한을 해제한 뒤 삭제해 주세요." }, 409);
            }
            const query = new URLSearchParams({ id: `eq.${id}` });
            const { response, data } = await supabaseRequest(config, `/rest/v1/members?${query}`, { method: "DELETE" });
            if (!response.ok) return respond({ error: data?.message || "프로필을 삭제하지 못했습니다." }, 500);
            return respond({ ok: true });
        }
        return respond({ error: "지원하지 않는 요청입니다." }, 405);
    } catch (error) {
        return respond({ error: error.message || "요청을 처리하지 못했습니다." }, 500);
    }
}
