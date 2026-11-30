import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../member-edit.html", import.meta.url), "utf8");
const editorScript = await readFile(new URL("../js/member-edit-page.js", import.meta.url), "utf8");
const memberCallback = await readFile(new URL("../js/member-editor.js", import.meta.url), "utf8");

test("dedicated profile page includes editable member fields and a return link", () => {
    assert.match(page, /class="nav-wrap"/);
    assert.match(page, /class="mainmenu"/);
    assert.match(page, /src="\/js\/member-login-menu\.js"/);
    for (const id of [
        "member-edit-login",
        "member-invite-form",
        "member-invite-name",
        "member-invite-email",
        "member-invite-reason",
        "member-profile-form",
        "member-profile-selector",
        "member-profile-name",
        "member-profile-role",
        "member-profile-photo",
        "member-profile-career",
        "member-profile-message"
    ]) {
        assert.match(page, new RegExp(`id="${id}"`));
    }
    assert.match(page, /href="\/member\.html"/);
    assert.match(page, /id="invite-request"/);
});

test("editor checks account permissions and uses the protected members update flow", () => {
    assert.match(editorScript, /\.from\("member_access"\)/);
    assert.match(editorScript, /access\?\.is_admin \|\| access\?\.member_id/);
    assert.match(editorScript, /\.from\("members"\)[\s\S]*?\.update\(payload\)/);
    assert.match(editorScript, /\/api\/member-login-access/);
    assert.match(editorScript, /loginForm\.hidden = false/);
    assert.match(editorScript, /mailto:polalab2019@gmail\.com\?subject=/);
});

test("magic links return through the existing member callback then continue to the editor", () => {
    assert.match(editorScript, /localStorage\.setItem\("polalabMemberEditAfterLogin", "true"\)/);
    assert.match(editorScript, /emailRedirectTo: `\$\{window\.location\.origin\}\/member\.html`/);
    assert.match(memberCallback, /localStorage\.getItem\("polalabMemberEditAfterLogin"\)/);
    assert.match(memberCallback, /window\.location\.assign\("\/member-edit\.html"\)/);
});
