import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../functions/api/member-profiles.js";

test("member profile management fails closed without server secrets", async () => {
    const response = await onRequest({
        request: new Request("https://example.test/api/member-profiles"),
        env: {}
    });
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /비밀키 설정/);
});

test("member profile management requires an authenticated caller", async () => {
    const response = await onRequest({
        request: new Request("https://example.test/api/member-profiles"),
        env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
    });
    assert.equal(response.status, 401);
});

test("adding a member profile stores its private email without sending an invite", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async (input, options = {}) => {
        const url = new URL(input);
        const method = options.method || "GET";
        const body = options.body ? JSON.parse(options.body) : null;
        requests.push({ path: url.pathname, method, body });

        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("is_admin") === "eq.true") {
            return json([{ user_id: "admin-user" }]);
        }
        if (url.pathname === "/auth/v1/admin/users") return json({ users: [] });
        if (url.pathname === "/rest/v1/members" && method === "GET") return json([{ sort_order: 8 }]);
        if (url.pathname === "/rest/v1/members" && method === "POST") return json([body]);
        if (url.pathname === "/rest/v1/member_contacts" && method === "GET") return json([]);
        if (url.pathname === "/rest/v1/member_contacts" && method === "POST") return json([]);
        return json({ message: `Unexpected request: ${method} ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "POST",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: "새 구성원",
                    email: "new.member@example.com",
                    role: "",
                    career_items: []
                })
            }),
            env: {
                SUPABASE_URL: "https://project.supabase.co",
                SUPABASE_SECRET_KEY: "server-only-test-key"
            }
        });

        const result = await response.json();
        assert.equal(response.status, 201);
        assert.equal(result.invited, false);
        assert.equal(result.linked, false);
        assert.equal(result.profile.email, "new.member@example.com");
        assert.equal(result.profile.role, "");
        assert.deepEqual(requests.find(item => item.path === "/rest/v1/member_contacts" && item.method === "POST")?.body, {
            member_id: result.profile.id,
            email: "new.member@example.com"
        });
        assert.equal(requests.some(item => item.path === "/auth/v1/invite"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("adding a member profile rejects an email already stored for another profile", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async input => {
        const url = new URL(input);
        requests.push(url.pathname);
        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access") return json([{ user_id: "admin-user" }]);
        if (url.pathname === "/rest/v1/member_contacts") return json([{ member_id: "existing-profile" }]);
        return json({ message: `Unexpected request: ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "POST",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ name: "중복 구성원", email: "existing@example.com" })
            }),
            env: {
                SUPABASE_URL: "https://project.supabase.co",
                SUPABASE_SECRET_KEY: "server-only-test-key"
            }
        });

        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /이미 다른 구성원 프로필에서 사용하는 이메일/);
        assert.equal(requests.includes("/rest/v1/members"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});
