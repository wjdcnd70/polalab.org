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
