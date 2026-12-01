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

test("saving a member profile rejects an email used by another profile", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async (input, options = {}) => {
        const url = new URL(input);
        requests.push({ path: url.pathname, method: options.method || "GET" });
        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("user_id") === "eq.admin-user") {
            return json([{ user_id: "admin-user", is_admin: true }]);
        }
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("member_id") === "eq.profile-1") return json([]);
        if (url.pathname === "/rest/v1/member_contacts") return json([{ member_id: "other-profile" }]);
        return json({ message: `Unexpected request: ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "PATCH",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: "profile-1", email: "used@example.com", is_admin: false })
            }),
            env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
        });

        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /이미 다른 구성원 프로필에서 사용하는 이메일/);
        assert.equal(requests.some(item => item.path === "/rest/v1/member_contacts" && item.method === "POST"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("saving an unlinked member email stores it without inviting or creating an account", async () => {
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
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("user_id") === "eq.admin-user") {
            return json([{ user_id: "admin-user", is_admin: true }]);
        }
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("member_id") === "eq.profile-1") return json([]);
        if (url.pathname === "/rest/v1/member_contacts" && method === "GET") return json([]);
        if (url.pathname === "/auth/v1/admin/users") return json({ users: [] });
        if (url.pathname === "/rest/v1/member_contacts" && method === "POST") return json([]);
        return json({ message: `Unexpected request: ${method} ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "PATCH",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: "profile-1", email: "new@example.com", is_admin: false })
            }),
            env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
        });

        const result = await response.json();
        assert.equal(response.status, 200);
        assert.equal(result.invited, false);
        assert.equal(result.linked, false);
        assert.deepEqual(requests.find(item => item.path === "/rest/v1/member_contacts" && item.method === "POST")?.body, {
            member_id: "profile-1",
            email: "new@example.com"
        });
        assert.equal(requests.some(item => item.path === "/auth/v1/invite"), false);
        assert.equal(requests.some(item => item.path === "/rest/v1/member_access" && item.method === "POST"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("saving a member profile rejects another Auth account email", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async (input, options = {}) => {
        const url = new URL(input);
        const method = options.method || "GET";
        requests.push({ path: url.pathname, method });
        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("user_id") === "eq.admin-user") {
            return json([{ user_id: "admin-user", is_admin: true }]);
        }
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("member_id") === "eq.profile-1") {
            return json([{ user_id: "profile-user", member_id: "profile-1", is_admin: false }]);
        }
        if (url.pathname === "/rest/v1/member_contacts") return json([]);
        if (url.pathname === "/auth/v1/admin/users") {
            return json({ users: [
                { id: "profile-user", email: "profile@example.com" },
                { id: "other-user", email: "taken@example.com" }
            ] });
        }
        return json({ message: `Unexpected request: ${method} ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "PATCH",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: "profile-1", email: "taken@example.com", is_admin: false })
            }),
            env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
        });

        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /이미 다른 로그인 계정에서 사용하는 이메일/);
        assert.equal(requests.some(item => item.path === "/auth/v1/admin/users/profile-user" && item.method === "PUT"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("email validation runs without changing a profile before its form is saved", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async (input, options = {}) => {
        const url = new URL(input);
        const method = options.method || "GET";
        requests.push({ path: url.pathname, method });
        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("user_id") === "eq.admin-user") {
            return json([{ user_id: "admin-user", is_admin: true }]);
        }
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("member_id") === "eq.profile-1") return json([]);
        if (url.pathname === "/rest/v1/member_contacts") return json([]);
        if (url.pathname === "/auth/v1/admin/users") return json({ users: [] });
        return json({ message: `Unexpected request: ${method} ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "PATCH",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: "profile-1", email: "available@example.com", is_admin: false, validate_only: true })
            }),
            env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
        });

        assert.equal(response.status, 200);
        assert.equal((await response.json()).ok, true);
        assert.equal(requests.some(item => item.method === "POST" || item.method === "PUT" || item.method === "DELETE"), false);
        assert.equal(requests.some(item => item.path === "/auth/v1/invite"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("the current admin cannot delete their own member profile", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async (input, options = {}) => {
        const url = new URL(input);
        requests.push({ path: url.pathname, method: options.method || "GET" });
        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("user_id") === "eq.admin-user") {
            return json([{ user_id: "admin-user", is_admin: true }]);
        }
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("member_id") === "eq.admin-profile") {
            return json([{ user_id: "admin-user", member_id: "admin-profile", is_admin: true }]);
        }
        return json({ message: `Unexpected request: ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "DELETE",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: "admin-profile" })
            }),
            env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
        });

        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /현재 로그인한 계정의 구성원 프로필은 삭제할 수 없습니다/);
        assert.equal(requests.some(item => item.path === "/rest/v1/members" && item.method === "DELETE"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("an admin profile cannot be deleted even by a different admin", async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
    });
    globalThis.fetch = async (input, options = {}) => {
        const url = new URL(input);
        requests.push({ path: url.pathname, method: options.method || "GET" });
        if (url.pathname === "/auth/v1/user") return json({ id: "admin-user" });
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("user_id") === "eq.admin-user") {
            return json([{ user_id: "admin-user", is_admin: true }]);
        }
        if (url.pathname === "/rest/v1/member_access" && url.searchParams.get("member_id") === "eq.other-admin-profile") {
            return json([{ user_id: "other-admin-user", member_id: "other-admin-profile", is_admin: true }]);
        }
        return json({ message: `Unexpected request: ${url.pathname}` }, 500);
    };

    try {
        const response = await onRequest({
            request: new Request("https://example.test/api/member-profiles", {
                method: "DELETE",
                headers: {
                    Authorization: "Bearer admin-session",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id: "other-admin-profile" })
            }),
            env: { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "server-only-test-key" }
        });

        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /어드민 권한이 있는 구성원은 삭제할 수 없습니다/);
        assert.equal(requests.some(item => item.path === "/rest/v1/members" && item.method === "DELETE"), false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});
