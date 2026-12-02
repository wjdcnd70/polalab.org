import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../member-edit.html", import.meta.url), "utf8");
const homePage = await readFile(new URL("../index.html", import.meta.url), "utf8");
const legislativeActivitiesPage = await readFile(new URL("../work_01.html", import.meta.url), "utf8");
const publicResearchActivitiesScript = await readFile(new URL("../js/research-activities-public.js", import.meta.url), "utf8");
const defaultResearchActivityPdf = await readFile(new URL("../output/pdf/research-activity-default.pdf", import.meta.url));
const bookRingsImage = await readFile(new URL("../images/common/book-rings.svg", import.meta.url), "utf8");
const fieldBookmarkImage = await readFile(new URL("../images/common/scroll-law-bookmark.png", import.meta.url));
const donationPage = await readFile(new URL("../donation.html", import.meta.url), "utf8");
const donationReportsScript = await readFile(new URL("../js/donation-reports.js", import.meta.url), "utf8");
const donationReportsCss = await readFile(new URL("../css/donation-reports.css", import.meta.url), "utf8");
const commonCss = await readFile(new URL("../css/common.css", import.meta.url), "utf8");
const styleCss = await readFile(new URL("../css/style.css", import.meta.url), "utf8");
const editorScript = await readFile(new URL("../js/member-edit-page.js", import.meta.url), "utf8");
const memberCallback = await readFile(new URL("../js/member-editor.js", import.meta.url), "utf8");
const editorCss = await readFile(new URL("../css/member-edit.css", import.meta.url), "utf8");
const profileApi = await readFile(new URL("../functions/api/member-profiles.js", import.meta.url), "utf8");
const sessionTimeout = await readFile(new URL("../js/member-session-timeout.js", import.meta.url), "utf8");
const memberSchema = await readFile(new URL("../supabase/schema.sql", import.meta.url), "utf8");
const memberMigration = await readFile(new URL("../supabase/migrations/20261130_admin_reorder_members.sql", import.meta.url), "utf8");
const adminFlagMigration = await readFile(new URL("../supabase/migrations/20261130_member_admin_flag_policy.sql", import.meta.url), "utf8");
const serviceRoleMigration = await readFile(new URL("../supabase/migrations/20261201_grant_member_profile_service_role.sql", import.meta.url), "utf8");
const contactMigration = await readFile(new URL("../supabase/migrations/20261201_member_contacts.sql", import.meta.url), "utf8");
const donationReportsMigration = await readFile(new URL("../supabase/migrations/20261201_donation_usage_reports.sql", import.meta.url), "utf8");
const donationReportStorageMigration = await readFile(new URL("../supabase/migrations/20261201_donation_usage_report_storage.sql", import.meta.url), "utf8");
const researchActivitiesMigration = await readFile(new URL("../supabase/migrations/20261201_research_activities.sql", import.meta.url), "utf8");
const researchActivityStorageMigration = await readFile(new URL("../supabase/migrations/20261201_research_activity_storage.sql", import.meta.url), "utf8");
const removeResearchActivityCoverMigration = await readFile(new URL("../supabase/migrations/20261202_remove_research_activity_cover_image.sql", import.meta.url), "utf8");
const moveFunction = editorScript.match(/async function moveSelectedProfile[\s\S]*?\n}\n/)?.[0] || "";

test("dedicated profile page includes editable member fields and a return link", () => {
    assert.match(editorCss, /^body \{ min-height: 100vh; background: #fff; color: #292624; \}/);
    assert.match(page, /class="nav-wrap"/);
    assert.match(page, /class="mainmenu"/);
    assert.match(page, /src="\/js\/member-login-menu\.js"/);
    assert.match(page, /<h1>홈페이지 관리<\/h1>/);
    assert.doesNotMatch(page, /구성원 관리|초대 요청|member-invite|invite-request/);
    for (const id of [
        "member-edit-login",
        "member-admin-menu",
        "member-admin-donation-view",
        "member-admin-research-view",
        "member-admin-profile-view",
        "donation-usage-status",
        "donation-usage-list",
        "donation-usage-form",
        "donation-usage-year",
        "donation-usage-pdf",
        "research-activity-form",
        "research-activity-date",
        "research-activity-field",
        "research-activity-title",
        "research-activity-content",
        "research-activity-attachment",
        "research-activity-list",
        "member-profile-form",
        "member-profile-selector",
        "member-profile-email",
        "member-profile-add",
        "member-profile-delete",
        "member-profile-is-admin",
        "member-profile-move-up",
        "member-profile-move-down",
        "member-profile-name",
        "member-profile-role",
        "member-profile-photo",
        "member-profile-career",
        "member-profile-message"
    ]) {
        assert.match(page, new RegExp(`id="${id}"`));
    }
    assert.match(page, /href="\/member\.html"/);
    assert.match(page, /data-admin-view="donation-usage"[^>]*>기부금 활용실적/);
    assert.match(page, /data-admin-view="research-activities"[^>]*>연구소 활동/);
    assert.match(page, /data-admin-view="profiles"[^>]*>프로필/);
    assert.ok(page.indexOf('data-admin-view="research-activities"') < page.indexOf('data-admin-view="donation-usage"'));
    assert.ok(page.indexOf('data-admin-view="donation-usage"') < page.indexOf('data-admin-view="profiles"'));
    assert.match(page, /<select id="research-activity-field"[^>]*>[\s\S]*<option value="입법">입법<\/option>[\s\S]*<option value="교육">교육<\/option>[\s\S]*<option value="연구">연구<\/option>[\s\S]*<option value="기타">기타<\/option>/);
    assert.match(editorScript, /RESEARCH_ACTIVITY_FIELDS = new Set\(\["입법", "교육", "연구", "기타"\]\)/);
    assert.match(page, /id="member-profile-delete"[^>]*>선택 구성원 삭제<\/button>/);
});

test("homepage refresh focuses the first top-level menu", () => {
    assert.match(homePage, /<li class="dropbtn" tabindex="0" onclick="window\.location\.href='company\.html'">연구소 소개<\/li>/);
    assert.match(homePage, /firstHomeMenu\.addEventListener\("keydown"[\s\S]*?event\.key === "Enter"[\s\S]*?firstHomeMenu\.click\(\)[\s\S]*?requestAnimationFrame\(\(\) => firstHomeMenu\.focus\(\)\)/);
});

test("legislative activity info reads only legislative records and shows selected details", () => {
    assert.match(legislativeActivitiesPage, /<h3 class="sub_title research-activity-public-heading">입법 분야 활동<\/h3>/);
    assert.doesNotMatch(legislativeActivitiesPage, /<h3>연구소 활동 : 입법 분야<\/h3>/);
    assert.doesNotMatch(legislativeActivitiesPage, /<h3><span>연구소 활동<\/span>입법 분야<\/h3>/);
    assert.match(legislativeActivitiesPage, /촘촘하게 법령으로 조문화되어야 합니다\.<\/strong><br>\s*적지 않은 법령/);
    assert.match(legislativeActivitiesPage, /<div class="sub_nav work-activity-field-nav">/);
    assert.doesNotMatch(legislativeActivitiesPage, /<h4>목록<\/h4>/);
    assert.doesNotMatch(legislativeActivitiesPage, /class="paging"/);
    for (const id of ["research-activity-public-list", "research-activity-public-title", "research-activity-public-content", "research-activity-public-pdf", "research-activity-public-pdf-tools", "research-activity-public-pdf-open", "research-activity-public-pdf-download"]) {
        assert.match(legislativeActivitiesPage, new RegExp(`id="${id}"`));
    }
    assert.match(legislativeActivitiesPage, /src="\/js\/research-activities-public\.js"/);
    assert.match(publicResearchActivitiesScript, /\.from\("research_activities"\)/);
    assert.match(publicResearchActivitiesScript, /\.eq\("activity_field", "입법"\)/);
    assert.ok(publicResearchActivitiesScript.indexOf('.order("activity_date", { ascending: false })') < publicResearchActivitiesScript.indexOf('.order("display_order", { ascending: true })'));
    assert.match(publicResearchActivitiesScript, /characters\.length > 20 \? `\$\{characters\.slice\(0, 19\)\.join\(""\)\}…`/);
    assert.match(publicResearchActivitiesScript, /button\.title = activity\.title/);
    assert.match(publicResearchActivitiesScript, /activity_id,activity_date,title,content,attachment_path,display_order/);
    assert.doesNotMatch(publicResearchActivitiesScript, /cover_image_path/);
    assert.match(editorScript, /DEFAULT_RESEARCH_ACTIVITY_ATTACHMENT_URL = "\/output\/pdf\/research-activity-default\.pdf"/);
    assert.match(editorScript, /payload\.attachment_path = `\$\{window\.location\.origin\}\$\{DEFAULT_RESEARCH_ACTIVITY_ATTACHMENT_URL\}`/);
    assert.match(publicResearchActivitiesScript, /const DEFAULT_ATTACHMENT_URL = "\/output\/pdf\/research-activity-default\.pdf"/);
    assert.doesNotMatch(legislativeActivitiesPage, /id="research-activity-attachment"[^>]*required/);
    assert.equal(defaultResearchActivityPdf.subarray(0, 5).toString("ascii"), "%PDF-");
    assert.match(publicResearchActivitiesScript, /pdfPreview\.src = `\$\{attachmentUrl\}#toolbar=1&navpanes=0`/);
    assert.match(publicResearchActivitiesScript, /pdfOpenLink\.href = attachmentUrl/);
    assert.match(publicResearchActivitiesScript, /pdfDownloadLink\.href = attachmentUrl/);
    assert.match(legislativeActivitiesPage, /입법 분야 활동/);
    assert.match(commonCss, /\.sub_title\.research-activity-public-heading \{ color: #3059dc; font-size: 20px; font-weight: 700; \}/);
    assert.match(commonCss, /body\.research-activity-page \{ min-width: 0; \}/);
    assert.match(commonCss, /body\.research-activity-page \{ background: #fff; \}/);
    assert.match(commonCss, /\.nav-wrap \.nav ul\.mainmenu \.dropdown li \{display:inline-block;\s*color:#1a1a1a; font-size:18px;/);
    assert.match(commonCss, /\.nav-wrap \.nav ul\.mainmenu \.dropdown li\.checked \{ font-weight: 700; \}/);
    assert.match(legislativeActivitiesPage, /<li class="dropbtn" onclick="window\.location\.href='work_01\.html'">연구소 활동<\/li>/);
    assert.match(commonCss, /body\.research-activity-page \.work_info \.text_t h3 \{ margin: 18px 0 38px; font-size: 34px; line-height: 1\.25; \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info \.text_t h3 \{ margin-bottom: 28px; font-size: 26px; \}/);
    assert.match(commonCss, /research-activity-content#contents \{ width: calc\(100vw - 48px\); min-width: 0; max-width: 1200px; \}/);
    assert.match(commonCss, /\.sub_nav\.work-activity-field-nav \{ position: static; display: block; width: min\(1200px, calc\(100% - 48px\)\); max-width: 1200px; height: auto;/);
    assert.match(commonCss, /\.sub_nav\.work-activity-field-nav ul \{ display: flex; width: 100%/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li \{ flex: 0 0 136px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li:has\(> a\.checked\) \{ flex-basis: 176px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li a \{ display: flex; align-items: center; justify-content: center; gap: 8px; position: relative; width: 100%; min-width: 0;/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav ul \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); gap: 6px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav ul \{ align-items: flex-end; justify-content: flex-start; gap: 10px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li a \{[^}]*height: 48px;[^}]*font-size: 14px;/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li a\.checked \{ height: 64px; color: #292724; background: #fffdf8; border-bottom-color: #fffdf8; font-size: 18px;/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li a\.checked::before \{ display: inline-block; flex: 0 0 44px; width: 44px; height: 44px; background: url\('\/images\/common\/scroll-law-bookmark\.png'\) center \/ contain no-repeat;/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li a \{ min-width: 0; height: 42px; gap: 5px; padding: 6px; font-size: 12px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.sub_nav\.work-activity-field-nav li a\.checked \{ height: 54px; font-size: 16px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info::before \{[^}]*book-rings\.svg[^}]*repeat-y/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); align-items: center; gap: 76px;/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \.work_img_t img \{ float: none; display: block; width: calc\(100% - 2em\); height: auto; aspect-ratio: 5 \/ 3; object-fit: cover; border-radius: 16px;/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \.text_t \{ width: auto; margin-right: 2em; padding: 0; font-size: 20px; line-height: 1\.8; transform: translateY\(-40px\); \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \.text_t > strong \{ display: block; margin-bottom: 8px; \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \.work_img_t img \{[^}]*transform: translateX\(2em\); \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \.text_t \{ margin-right: 0; font-size: 20px; line-height: 1\.8; transform: none; \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info_l \.work_img_t img \{ width: 100%; transform: none; \}/);
    assert.match(commonCss, /body\.research-activity-page #work_01 \.work_img_t::after \{ display: none; \}/);
    assert.match(commonCss, /body\.research-activity-page \.work_info::before \{[^}]*width: 44px;[^}]*book-rings\.svg[^}]*44px 72px repeat-y/);
    assert.match(bookRingsImage, /<svg[^>]+viewBox="0 0 44 72"/);
    assert.match(bookRingsImage, /stroke="url\(#steel\)"/);
    assert.equal(fieldBookmarkImage.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.match(commonCss, /body\.research-activity-page \.work_info \{ position: relative;[^}]*background: linear-gradient\(90deg, #fffdf8 0%, #fffdf8 46%, #e5dccd 49%, #d7ccbb 50%, #f4eee3 51%, #fffdf8 54%, #fffdf8 100%\)/);
    assert.match(commonCss, /#contents\.research-activity-content #research-activity-public \{ display: grid; grid-template-columns: minmax\(0, 25fr\) minmax\(0, 75fr\);/);
    assert.match(commonCss, /#contents\.research-activity-content #research-activity-public \.research-activity-public__list-panel \{ min-width: 0; max-width: none; height: auto;/);
    assert.match(commonCss, /research-activity-public__main \{ display: grid; grid-template-columns: 42fr 58fr;/);
    assert.match(commonCss, /research-activity-public__list-panel li::before \{[^}]*background: url\("\/images\/common\/ico_bullet\.svg"\)/);
    assert.match(commonCss, /research-activity-public__list-panel button \{[^}]*font-size: 18px/);
    assert.match(commonCss, /research-activity-public__list-panel button:hover, \.research-activity-public__list-panel button\[aria-pressed="true"\] \{[^}]*text-decoration: none/);
    assert.match(commonCss, /research-activity-public__attachment iframe \{ display: block; width: 100%; height: min\(82vh, 960px\); border: 0; background: #f7f6f4;/);
    assert.match(commonCss, /research-activity-public__attachment iframe \{ height: 76vh; \}/);
});

test("shared footer details use compact spacing and flow on one line", () => {
    for (const stylesheet of [commonCss, styleCss]) {
        assert.match(stylesheet, /\.footer \.box \{[^}]*padding:12\.5px 0/);
        assert.match(stylesheet, /\.footer \.box \{[^}]*white-space:pre-wrap/);
        assert.match(stylesheet, /\.line_box2, \.line_box3 \{[^}]*margin:20px 0/);
        assert.match(stylesheet, /\.menu_bottom li a \{[^}]*color:#aaa/);
        assert.match(stylesheet, /\.footer \.copy \{[^}]*color:#aaa/);
    }
    assert.match(donationPage, /<div class="box">[^<]*   대표 : 강호정   사업자등록번호/);
});

test("research activity migrations include date-first fields and admin-only editing", () => {
    assert.match(researchActivitiesMigration, /create table if not exists public\.research_activities \(\s*activity_date date not null,\s*activity_id uuid/);
    for (const column of ["activity_field", "title", "content", "attachment_path", "display_order"]) {
        assert.match(researchActivitiesMigration, new RegExp(`\\b${column}\\b`));
    }
    assert.match(removeResearchActivityCoverMigration, /drop column if exists cover_image_path/);
    assert.match(researchActivitiesMigration, /Public can read research activities/);
    assert.match(researchActivitiesMigration, /Admins can manage research activities/);
    assert.match(researchActivityStorageMigration, /research-activity-assets/);
    assert.match(researchActivityStorageMigration, /application\/pdf/);
    assert.match(researchActivityStorageMigration, /image\/jpeg/);
    assert.match(researchActivityStorageMigration, /Admins can upload research activity assets/);
});

test("editor checks account permissions and uses the protected members update flow", () => {
    assert.match(editorScript, /\.from\("member_access"\)/);
    assert.match(editorScript, /access\?\.is_admin \|\| access\?\.member_id/);
    assert.match(editorScript, /\.from\("members"\)[\s\S]*?\.update\(payload\)/);
    assert.match(editorScript, /\/api\/member-login-access/);
    assert.match(editorScript, /loginForm\.hidden = false/);
    assert.match(editorScript, /callProfileApi\("POST"/);
    assert.match(editorScript, /callProfileApi\("DELETE"/);
    assert.match(editorScript, /callProfileApi\("PATCH"/);
    assert.match(editorScript, /adminRoleInput\.checked/);
    assert.match(editorScript, /adminRoleWrap\.hidden = !access\?\.is_admin \|\| creatingProfile/);
    assert.match(editorScript, /const adminRoleChanged = adminRoleInput\.checked !== \(activeProfile\.is_admin === true\)/);
    assert.match(editorScript, /if \(\(emailChanged \|\| adminRoleChanged\) && !adminApiAvailable\)/);
    assert.doesNotMatch(editorScript, /\.update\(\{ is_admin: adminRoleInput\.checked \}\)/);
    assert.match(editorScript, /admin_reorder_members/);
    assert.match(editorScript, /access\.is_admin \? "example@domain\.com"/);
    assert.match(editorScript, /saveProfileOrderDirectly/);
    assert.match(moveFunction, /orderDirty = true/);
    assert.doesNotMatch(moveFunction, /\.rpc\(/);
    assert.match(editorScript, /if \(orderDirty\) await persistProfileOrder\(\)/);
    assert.match(editorScript, /polalabMemberDirectoryOrderUpdatedAt/);
    assert.match(editorScript, /supabase\.auth\.updateUser\(/);
    assert.match(editorScript, /DEFAULT_MEMBER_PHOTO/);
    assert.match(editorScript, /profileForm\.elements\.role\.value = ""/);
    assert.match(editorScript, /const role = profileForm\.elements\.role\.value\.trim\(\)/);
    assert.match(editorScript, /초대 메일은 보내지 않았습니다/);
    assert.match(editorScript, /async function showAdminView\(view\)/);
    assert.match(editorScript, /const firstAdminMenu = adminMenuButtons\[0\];[\s\S]*?await showAdminView\(firstAdminMenu\?\.dataset\.adminView \|\| "profiles"\);[\s\S]*?requestAnimationFrame\(\(\) => firstAdminMenu\?\.focus\(\)\)/);
    assert.match(editorScript, /if \(!access\?\.is_admin\) return/);
    assert.match(editorScript, /from\("donation_usage_reports"\)/);
    assert.match(editorScript, /from\("donation-usage-reports"\)/);
    assert.match(editorScript, /deleteDonationUsageReport/);
    assert.match(editorScript, /async function loadResearchActivities\(\)/);
    assert.match(editorScript, /from\("research_activities"\)/);
    assert.match(editorScript, /title\.textContent = activity\.title;[\s\S]*?details\.append\(title\);/);
    assert.doesNotMatch(editorScript, /title\.textContent = `\$\{activity\.activity_date\}.*activity\.activity_field/);
    assert.match(editorScript, /from\("research-activity-assets"\)\.upload/);
    assert.match(editorScript, /function editResearchActivity\(/);
    assert.match(editorScript, /async function deleteResearchActivity\(/);
    assert.match(page, /id="research-activity-attachment-button"[^>]*>파일 선택</);
    assert.match(editorScript, /hasUploadedAttachment \? "파일 변경" : "파일 선택"/);
    assert.match(editorScript, /isDefaultResearchActivityAttachment/);
    assert.match(editorScript, /researchActivityAttachment\.addEventListener\("change"/);
    assert.doesNotMatch(page, /research-activity-cancel|수정 취소/);
    assert.doesNotMatch(editorScript, /researchActivityCancelButton|research-activity-cancel/);
    assert.match(donationPage, /donation-reports-list/);
    for (const id of [
        "donation-report-preview-frame"
    ]) {
        assert.match(donationPage, new RegExp(`id="${id}"`));
    }
    assert.match(donationReportsScript, /function selectReport\(/);
    assert.match(donationReportsScript, /\.order\("report_year", \{ ascending: false \}\)/);
    assert.doesNotMatch(donationPage, /donation-report-zoom-(?:out|in)|aria-label="(?:축소|확대)"/);
    assert.doesNotMatch(donationReportsScript, /zoomPercent|donation-report-zoom/);
    assert.doesNotMatch(donationPage, /선택된 파일 미리보기|이전 페이지|다음 페이지|>맞춤</);
    assert.ok(donationPage.indexOf('id="donation-reports-status"') < donationPage.indexOf('class="donation-reports-layout"'));
    assert.doesNotMatch(donationPage, /donation-report-download|파일 다운로드/);
    assert.doesNotMatch(donationPage, /view\.html\?idx=(?:121|51|50)/);
    assert.match(donationPage, /class="footer"/);
    assert.match(donationReportsScript, /from\("donation_usage_reports"\)/);
    assert.match(donationReportsScript, /donation-usage-reports/);
    assert.match(donationReportsCss, /grid-template-columns: minmax\(140px, 1fr\) minmax\(0, min\(836px, calc\(100% - 152px\)\)\)/);
    assert.match(donationReportsCss, /donation-reports > p[^\n]*font-weight: 400/);
    assert.match(donationReportsCss, /#contents #info_box \{ margin-bottom: 20px; \}/);
    assert.match(donationReportsCss, /donation-reports > p[^\n]*color: #8a756b; font-size: 20px/);
    assert.match(donationReportsCss, /donation-reports li a[^\n]*font-size: 18px/);
    assert.match(donationReportsCss, /donation-reports li a[^\n]*font-weight: 400/);
    assert.match(donationReportsCss, /ico_bullet\.svg/);
    assert.match(donationReportsScript, /\$\{report\.report_year\}년 기부금 활용실적/);
    assert.doesNotMatch(donationReportsScript, /명세서 \(PDF\)/);
    assert.match(donationReportsScript, /공익법인법에 따라, 사단법인 정책법령연구소의 해당 연도 연간 기부금 모금액 및 활용실적 명세서를 공개합니다/);
    assert.match(editorScript, /donationUsageForm\.addEventListener\("submit"/);
    assert.match(editorScript, /\.eq\("report_year", year\)/);
    assert.match(editorScript, /중복 등록은 할 수 없습니다/);
    assert.ok(editorScript.indexOf('.maybeSingle()') < editorScript.indexOf('.from("donation-usage-reports")\n            .upload'));
    assert.match(donationReportStorageMigration, /Admins can upload donation usage report PDFs/);
    assert.match(donationReportStorageMigration, /Admins can delete donation usage report PDFs/);
    assert.match(donationReportStorageMigration, /Public can view donation usage report PDFs/);
    assert.match(page, /data-admin-view="profiles"[^>]*aria-pressed="true">프로필</);
    assert.ok(page.indexOf('data-admin-view="research-activities"') < page.indexOf('data-admin-view="donation-usage"'));
    assert.match(editorScript, /validate_only: true/);
    assert.match(editorScript, /polalabMemberSelectedProfileId/);
    assert.match(editorScript, /requestAnimationFrame\(\(\) => firstAdminMenu\?\.focus\(\)\)/);
    assert.match(editorScript, /현재 로그인한 계정의 구성원은 삭제할 수 없습니다/);
    assert.match(profileApi, /현재 로그인한 계정의 구성원 프로필은 삭제할 수 없습니다/);
    assert.match(profileApi, /example@domain\.com/);
    assert.match(profileApi, /is_admin=eq\.true/);
    assert.match(profileApi, /member_contacts/);
    assert.match(contactMigration, /enable row level security/i);
    assert.match(contactMigration, /revoke all on public\.member_contacts from anon, authenticated/i);
    assert.match(contactMigration, /grant select, insert, update, delete on public\.member_contacts to service_role/i);
    assert.match(donationReportsMigration, /report_year smallint primary key/i);
    assert.match(donationReportsMigration, /statement_pdf_path text not null/i);
    assert.match(donationReportsMigration, /Public can read donation usage reports/);
    assert.match(donationReportsMigration, /Admins can manage donation usage reports/);
    assert.match(profileApi, /sort_order\.desc&limit=1/);
    assert.match(profileApi, /어드민 권한이 있는 구성원은 삭제할 수 없습니다/);
    assert.ok(editorScript.indexOf("validate_only: true") < editorScript.indexOf(".update(payload)"));
    assert.match(editorScript, /어드민 권한이 있는 구성원은 삭제할 수 없습니다/);
    assert.match(editorCss, /#member-profile-delete:disabled[^}]*cursor:\s*not-allowed/);
    assert.match(memberSchema, /admin_reorder_members/);
    assert.match(memberMigration, /Admins can update member admin flags/);
    assert.match(memberMigration, /grant update \(is_admin\)/);
    assert.match(adminFlagMigration, /grant update \(is_admin\)/);
    assert.match(serviceRoleMigration, /grant select, insert, update, delete on public\.members to service_role/i);
    assert.match(serviceRoleMigration, /grant select, insert, update, delete on public\.member_access to service_role/i);
    assert.match(sessionTimeout, /60 \* 60 \* 1000/);
    assert.match(editorCss, /#member-profile-move-up:disabled[^}]*background:\s*#d9d5d2/);
});

test("magic links return through the existing member callback then continue to the editor", () => {
    assert.match(editorScript, /localStorage\.setItem\("polalabMemberEditAfterLogin", "true"\)/);
    assert.match(editorScript, /emailRedirectTo: `\$\{window\.location\.origin\}\/member\.html`/);
    assert.match(memberCallback, /localStorage\.getItem\("polalabMemberEditAfterLogin"\)/);
    assert.match(memberCallback, /window\.location\.assign\("\/member-edit\.html"\)/);
    assert.match(memberCallback, /event\.key === ORDER_CHANGE_SIGNAL_KEY/);
});

test("successful login link requests prominently ask the user to check email", () => {
    assert.match(page, /id="member-edit-login-notice"[^>]*aria-live="polite"/);
    assert.match(editorScript, /메일함을 확인해 주세요\. 로그인 링크를 보냈습니다\./);
    assert.match(editorScript, /loginNotice\.classList\.add\("member-edit-login__notice--success"\)/);
    assert.match(editorCss, /\.member-edit-login__notice--success[^{]*\{[^}]*font-weight:\s*700/);
});
