import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const memberHtml = await readFile(new URL("../member.html", import.meta.url), "utf8");
const memberEditor = await readFile(new URL("../js/member-editor.js", import.meta.url), "utf8");
const routes = JSON.parse(await readFile(new URL("../_routes.json", import.meta.url), "utf8"));

test("member login menu starts hidden and is revealed only after the access check", () => {
    assert.match(memberHtml, /id="member-login-toggle"[^>]*\shidden(?:[\s>])/);
    assert.match(memberEditor, /fetch\("\/api\/member-login-access"/);
    assert.match(memberEditor, /loginToggle\.hidden = true/);
    assert.match(memberEditor, /result\.allowed === true/);
});

test("signed-in members get a link to the dedicated profile editor", () => {
    assert.match(memberHtml, /id="member-editor-link"[^>]*href="member-edit\.html"[^>]*hidden/);
    assert.match(memberEditor, /editorPageLink\.hidden = !\(activeUser && \(access\?\.is_admin \|\| access\?\.member_id\)\)/);
});

test("Pages Functions routing includes the member login access endpoint", () => {
    assert.deepEqual(routes.include, ["/api/member-login-access"]);
});
