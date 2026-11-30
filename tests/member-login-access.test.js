import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet } from "../functions/api/member-login-access.js";

function requestFor(clientIp, allowedIps) {
    const headers = clientIp ? { "CF-Connecting-IP": clientIp } : {};
    return onRequestGet({
        request: new Request("https://example.test/api/member-login-access", { headers }),
        env: { MEMBER_LOGIN_ALLOWED_IP: allowedIps }
    });
}

async function allowedFor(clientIp, allowedIps) {
    const response = requestFor(clientIp, allowedIps);
    return { response, body: await response.json() };
}

test("allows an IP listed as a single value", async () => {
    const { body } = await allowedFor("203.0.113.10", "203.0.113.10");
    assert.equal(body.allowed, true);
});

test("allows any exact IP in a comma-separated list", async () => {
    const { body } = await allowedFor(
        "198.51.100.25",
        "203.0.113.10, 198.51.100.25"
    );
    assert.equal(body.allowed, true);
});

test("allows IPs separated by newlines", async () => {
    const { body } = await allowedFor(
        "198.51.100.25",
        "203.0.113.10\n198.51.100.25"
    );
    assert.equal(body.allowed, true);
});

test("trims whitespace and ignores empty list entries", async () => {
    const { body } = await allowedFor(
        "203.0.113.10",
        " , 203.0.113.10 , , 198.51.100.25, "
    );
    assert.equal(body.allowed, true);
});

test("denies an IP that is not in the list", async () => {
    const { body } = await allowedFor(
        "192.0.2.8",
        "203.0.113.10, 198.51.100.25"
    );
    assert.equal(body.allowed, false);
});

test("denies requests with no client IP or an empty allow list", async () => {
    const missingClientIp = await allowedFor(undefined, "203.0.113.10");
    const emptyAllowList = await allowedFor("203.0.113.10", " , \n ");

    assert.equal(missingClientIp.body.allowed, false);
    assert.equal(emptyAllowList.body.allowed, false);
});

test("normalizes IPv4-mapped IPv6 client addresses", async () => {
    const { body } = await allowedFor("::ffff:203.0.113.10", "203.0.113.10");
    assert.equal(body.allowed, true);
});

test("returns private no-store JSON", async () => {
    const { response, body } = await allowedFor("203.0.113.10", "203.0.113.10");

    assert.deepEqual(body, { allowed: true });
    assert.equal(response.headers.get("cache-control"), "no-store, private");
    assert.match(response.headers.get("content-type"), /application\/json/);
});
