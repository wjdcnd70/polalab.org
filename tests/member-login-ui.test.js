import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const memberHtml = await readFile(new URL("../member.html", import.meta.url), "utf8");
const memberEditor = await readFile(new URL("../js/member-editor.js", import.meta.url), "utf8");
const loginMenu = await readFile(new URL("../js/member-login-menu.js", import.meta.url), "utf8");
const routes = JSON.parse(await readFile(new URL("../_routes.json", import.meta.url), "utf8"));
const htmlFileNames = (await readdir(new URL("../", import.meta.url))).filter(name => name.endsWith(".html"));
const standardPages = await Promise.all(htmlFileNames.map(async name => ({
    name,
    content: await readFile(new URL(`../${name}`, import.meta.url), "utf8")
}))).then(pages => pages.filter(page => page.content.includes('<ul class="mainmenu">')));

test("every standard navigation loads the IP-gated profile management menu", () => {
    assert.equal(standardPages.length, 20);
    for (const page of standardPages) {
        assert.match(page.content, /src="\/js\/member-login-menu\.js"/, `${page.name} loads the menu`);
    }
    assert.match(loginMenu, /memberMenu\.hidden = true/);
    assert.match(loginMenu, /fetch\("\/api\/member-login-access"/);
    assert.match(loginMenu, /memberMenu\.hidden = allowed !== true/);
    assert.match(loginMenu, /memberMenuLink\.textContent = "프로필 관리"/);
    assert.match(loginMenu, /memberMenuLink\.href = "\/member-edit\.html"/);
    assert.match(loginMenu, /donationMenu\.after\(memberMenu\)/);
    assert.match(loginMenu, /Keep the login entry hidden/);
    assert.doesNotMatch(memberHtml, /id="member-login-toggle"/);
});

test("the current page selects and bolds its matching top-level menu", () => {
    assert.match(loginMenu, /const normalizePath = path => path\.replace/);
    assert.match(loginMenu, /const activeDropdown = mainDropdowns\.find/);
    assert.match(loginMenu, /destinations\.some\(path => normalizePath\(path\) === currentPath\)/);
    assert.match(loginMenu, /item\?\.classList\.toggle\("checked", isActive\)/);
    assert.match(loginMenu, /item\?\.setAttribute\("aria-current", "page"\)/);
    assert.match(loginMenu, /item\?\.removeAttribute\("aria-current"\)/);
});

test("member directory has no account block or card-level profile edit controls", () => {
    assert.doesNotMatch(memberHtml, /초대 요청|member-invite-link/);
    assert.doesNotMatch(memberHtml, /id="member-invite-form"/);
    assert.doesNotMatch(memberHtml, /구성원 프로필은 로그인 후 수정할 수 있습니다\./);
    assert.doesNotMatch(memberHtml, /id="member-account"|id="member-logout"|id="member-editor"/);
    assert.doesNotMatch(memberEditor, /member-card-edit|data-edit-profile|로그아웃/);
    assert.match(memberEditor, /window\.location\.assign\("\/member-edit\.html"\)/);
});

test("Pages Functions routing includes the member login access endpoint", () => {
    assert.deepEqual(routes.include, ["/api/member-login-access", "/api/member-profiles"]);
});
