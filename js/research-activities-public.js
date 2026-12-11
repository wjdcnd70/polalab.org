import { supabase } from "./supabase-client.js";

function setActivityFieldTabWidths() {
    const nav = document.querySelector(".sub_nav.work-activity-field-nav");
    const list = nav?.querySelector("ul");
    if (!nav || !list) return;

    for (const item of list.querySelectorAll(":scope > li")) {
        const link = item.querySelector(":scope > a");
        if (!link) continue;

        const measuredItem = item.cloneNode(true);
        const measuredLink = measuredItem.querySelector(":scope > a");
        measuredItem.removeAttribute("style");
        measuredLink.removeAttribute("style");
        measuredItem.style.cssText = "position:absolute!important;left:-10000px!important;top:0!important;flex:0 0 auto!important;width:max-content!important;visibility:hidden!important;";
        measuredLink.style.cssText = "width:max-content!important;transition:none!important;";
        list.append(measuredItem);

        measuredLink.classList.remove("checked");
        const inactiveWidth = measuredLink.getBoundingClientRect().width;
        measuredLink.classList.add("checked");
        const activeWidth = measuredLink.getBoundingClientRect().width;
        measuredItem.remove();

        const stableWidth = Math.ceil(Math.max(inactiveWidth, activeWidth));
        item.style.flex = `0 0 ${stableWidth}px`;
        item.style.width = `${stableWidth}px`;
        link.style.width = `${stableWidth}px`;
    }
}

setActivityFieldTabWidths();
document.fonts?.ready.then(setActivityFieldTabWidths);
let activityFieldTabResizeTimer;
window.addEventListener("resize", () => {
    window.clearTimeout(activityFieldTabResizeTimer);
    activityFieldTabResizeTimer = window.setTimeout(setActivityFieldTabWidths, 100);
});

const activityRoot = document.querySelector("#oksam-panel") || document;
const status = activityRoot.querySelector("#research-activity-public-status");
const browser = activityRoot.querySelector("#research-activity-public");
const list = activityRoot.querySelector("#research-activity-public-list");
const detail = activityRoot.querySelector("#research-activity-public-detail");
const title = activityRoot.querySelector("#research-activity-public-title");
const content = activityRoot.querySelector("#research-activity-public-content");
const attachment = activityRoot.querySelector("#research-activity-public-attachment");
const pdfPreview = activityRoot.querySelector("#research-activity-public-pdf");
const photoPreview = activityRoot.querySelector("#research-activity-public-photo");
const pdfTools = activityRoot.querySelector("#research-activity-public-pdf-tools");
const pdfOpenLink = activityRoot.querySelector("#research-activity-public-pdf-open");
const pdfDownloadLink = activityRoot.querySelector("#research-activity-public-pdf-download");
const sourceLink = activityRoot.querySelector("#research-activity-public-source-link");
if (!status || !browser || !list || !detail || !title || !content || !attachment || !pdfPreview || !photoPreview || !pdfTools || !pdfOpenLink || !pdfDownloadLink || !sourceLink) {
    throw new Error("옥샘서재 패널 구성을 찾을 수 없습니다.");
}
const 분야탭목록 = Array.from(document.querySelectorAll(".work-activity-field-nav [role='tab'][data-activity-field]"));
const 소개패널목록 = Array.from(activityRoot.querySelectorAll("#work_info .work_info_l"));
const 활동제목 = activityRoot.querySelector("#research-activity-public-heading");
const 페이지이동목록 = Array.from(browser.querySelectorAll(".library-list-pagination"));
const 글이동목록 = Array.from(browser.querySelectorAll(".library-list-navigation"));
const 페이지크기 = 10;
let 선택된분야탭 = 분야탭목록.find(tab => tab.hash === window.location.hash) || 분야탭목록.find(tab => tab.getAttribute("aria-selected") === "true") || 분야탭목록[0];
let 전체활동목록 = [];
let 분야활동목록 = [];
let 현재페이지 = 1;
let 현재글번호 = 0;
let 전체페이지수 = 0;
let 불러오는중 = true;
let 불러오기실패 = false;
let attachmentPreviewGeneration = 0;

function getPublicUrl(path) {
    if (path.startsWith("/")) return new URL(path, window.location.origin).href;
    if (/^https?:\/\//i.test(path)) return path;
    return supabase.storage.from("research-activity-assets").getPublicUrl(path).data.publicUrl;
}

function showPdfPreview(url, filename) {
    photoPreview.hidden = true;
    pdfPreview.src = `${url}#toolbar=1&navpanes=0&page=1&selection=${attachmentPreviewGeneration}`;
    pdfOpenLink.href = url;
    pdfDownloadLink.href = url;
    pdfDownloadLink.download = filename;
    pdfTools.hidden = false;
    pdfPreview.hidden = false;
}

function renderActivity(activity, selectedButton) {
    const previewGeneration = ++attachmentPreviewGeneration;
    for (const button of list.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button === selectedButton));

    pdfPreview.hidden = true;
    photoPreview.hidden = true;
    photoPreview.onerror = null;
    photoPreview.removeAttribute("src");
    pdfTools.hidden = true;
    pdfOpenLink.removeAttribute("href");
    pdfDownloadLink.removeAttribute("href");
    pdfDownloadLink.removeAttribute("download");

    title.textContent = activity.title;
    content.textContent = activity.content || "";
    if (activity.detail_url) {
        sourceLink.href = activity.detail_url;
        sourceLink.hidden = false;
    } else {
        sourceLink.removeAttribute("href");
        sourceLink.hidden = true;
    }
    detail.hidden = false;
    attachment.hidden = false;

    const attachmentPath = activity.attachment_path;
    const attachmentUrl = getPublicUrl(attachmentPath);
    const filePath = attachmentPath.split(/[?#]/, 1)[0].toLowerCase();
    if (filePath.endsWith(".pdf")) {
        showPdfPreview(attachmentUrl, `${activity.title}.pdf`);
    } else {
        pdfPreview.src = "about:blank";
        photoPreview.alt = `${activity.title} 활동 사진`;
        photoPreview.onerror = () => {
            if (previewGeneration === attachmentPreviewGeneration) {
                photoPreview.onerror = null;
                photoPreview.hidden = true;
            }
        };
        photoPreview.hidden = false;
        photoPreview.src = attachmentUrl;
    }
}

function 목록도구갱신() {
    전체페이지수 = Math.ceil(분야활동목록.length / 페이지크기);
    for (const navigation of 페이지이동목록) {
        navigation.hidden = 전체페이지수 <= 1;
        const pageButtons = navigation.querySelector(".library-pagination__pages");
        pageButtons.replaceChildren();
        const firstPage = Math.max(1, Math.min(현재페이지 - 1, 전체페이지수 - 2));
        for (let page = firstPage; page <= Math.min(전체페이지수, firstPage + 2); page += 1) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "library-pagination__page";
            button.setAttribute("aria-controls", list.id);
            button.addEventListener("click", () => 페이지표시(page));
            pageButtons.append(button);
        }
        navigation.querySelector('[data-page-action="previous"]').disabled = 전체페이지수 <= 1;
        navigation.querySelector('[data-page-action="next"]').disabled = 전체페이지수 <= 1;
    }

    for (const navigation of 글이동목록) {
        navigation.hidden = 분야활동목록.length === 0;
        navigation.querySelector(".library-item-current").textContent = 분야활동목록.length ? String(현재글번호 + 1) : "0";
        navigation.querySelector(".library-item-total").textContent = String(분야활동목록.length);
    }

    for (const navigation of 페이지이동목록) {
        navigation.querySelectorAll(".library-pagination__page").forEach((button, index) => {
            const firstPage = Math.max(1, Math.min(현재페이지 - 1, 전체페이지수 - 2));
            const page = firstPage + index;
            button.hidden = page > 전체페이지수;
            button.dataset.page = String(page);
            if (page === 현재페이지) {
                const current = document.createElement("span");
                current.className = "library-pagination__current-page";
                current.textContent = String(page);
                const total = document.createElement("span");
                total.className = "library-pagination__total-pages";
                total.textContent = String(전체페이지수);
                button.replaceChildren(current, document.createTextNode(" / "), total);
                button.setAttribute("aria-current", "page");
                button.setAttribute("aria-label", `전체 ${전체페이지수} 페이지 중 ${page} 페이지`);
            } else {
                button.textContent = String(page);
                button.removeAttribute("aria-current");
                button.setAttribute("aria-label", `${page} 페이지`);
            }
        });
    }
}

function 활동선택(index) {
    if (!분야활동목록.length) return;
    현재글번호 = (index + 분야활동목록.length) % 분야활동목록.length;
    const page = Math.floor(현재글번호 / 페이지크기) + 1;
    if (page !== 현재페이지) {
        페이지표시(page, 현재글번호);
        return;
    }
    for (const navigation of 글이동목록) {
        navigation.querySelector(".library-item-current").textContent = String(현재글번호 + 1);
    }
    const localButton = list.children[현재글번호 % 페이지크기]?.querySelector("button");
    if (localButton) renderActivity(분야활동목록[현재글번호], localButton);
}

function 페이지표시(page, selectedIndex = (page - 1) * 페이지크기) {
    if (!분야활동목록.length || page < 1 || page > 전체페이지수) return;
    현재페이지 = page;
    const start = (page - 1) * 페이지크기;
    list.replaceChildren();
    for (const [index, activity] of 분야활동목록.slice(start, start + 페이지크기).entries()) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = activity.title;
        button.title = activity.title;
        button.setAttribute("aria-label", activity.title);
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => {
            현재글번호 = start + index;
            for (const navigation of 글이동목록) navigation.querySelector(".library-item-current").textContent = String(현재글번호 + 1);
            renderActivity(activity, button);
        });
        item.append(button);
        list.append(item);
    }
    목록도구갱신();
    const buttonIndex = Math.max(0, Math.min(selectedIndex - start, list.children.length - 1));
    list.children[buttonIndex]?.querySelector("button")?.click();
}

function 선택분야표시() {
    const field = 선택된분야탭?.dataset.activityField || activityRoot.dataset.activityField || document.body.dataset.activityField || "옥샘서재";
    const label = 선택된분야탭?.dataset.activityLabel || activityRoot.dataset.activityLabel || document.body.dataset.activityLabel || "옥샘서재";
    status.hidden = false;
    browser.hidden = true;
    detail.hidden = true;
    attachment.hidden = true;
    list.replaceChildren();
    if (불러오기실패) {
        status.textContent = `${label}을 불러오지 못했습니다.`;
        return;
    }
    분야활동목록 = 전체활동목록.filter(activity => activity.activity_field === field);
    if (!분야활동목록.length) {
        status.textContent = `등록된 ${label}이 없습니다.`;
        목록도구갱신();
        return;
    }
    현재페이지 = 1;
    현재글번호 = 0;
    status.hidden = true;
    browser.hidden = false;
    목록도구갱신();
    페이지표시(1);
}

function 분야선택(tab, updateAddress = true) {
    선택된분야탭 = tab;
    const tabPanelId = tab.getAttribute("aria-controls");
    for (const fieldTab of 분야탭목록) {
        const selected = fieldTab === tab;
        fieldTab.setAttribute("aria-selected", String(selected));
        fieldTab.tabIndex = selected ? 0 : -1;
        fieldTab.classList.toggle("checked", selected);
        if (selected) fieldTab.setAttribute("aria-current", "page");
        else fieldTab.removeAttribute("aria-current");
    }
    for (const panel of 소개패널목록) panel.hidden = panel.id !== tabPanelId;
    document.body.dataset.activityField = tab.dataset.activityField;
    document.body.dataset.activityLabel = tab.dataset.activityLabel;
    활동제목.textContent = tab.dataset.heading;
    document.querySelector(".research-activity-public__list-panel").setAttribute("aria-label", `${tab.dataset.activityLabel} 목록`);
    if (updateAddress) history.replaceState(null, "", `${location.pathname}${location.search}${tab.hash}`);
    if (불러오는중) {
        status.hidden = false;
        browser.hidden = true;
        status.textContent = `${tab.dataset.activityLabel}을 불러오고 있습니다.`;
    } else {
        선택분야표시();
    }
}

for (const [index, tab] of 분야탭목록.entries()) {
    tab.addEventListener("click", event => {
        event.preventDefault();
        분야선택(tab);
    });
    tab.addEventListener("keydown", event => {
        let nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % 분야탭목록.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + 분야탭목록.length) % 분야탭목록.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = 분야탭목록.length - 1;
        else return;
        event.preventDefault();
        분야선택(분야탭목록[nextIndex]);
        분야탭목록[nextIndex].focus();
    });
}

document.addEventListener("click", event => {
    const link = event.target.closest('a[href*="#field-"]');
    if (!link || link.matches('[role="tab"]')) return;
    const address = new URL(link.href, location.href);
    if (address.origin !== location.origin || address.pathname !== location.pathname) return;
    const tab = 분야탭목록.find(fieldTab => fieldTab.hash === address.hash);
    if (!tab) return;
    event.preventDefault();
    분야선택(tab);
});

if (분야탭목록.length) {
    const 초기분야탭 = 분야탭목록.find(tab => tab.hash === location.hash) || 선택된분야탭;
    분야선택(초기분야탭, false);
}

for (const navigation of 페이지이동목록) {
    navigation.addEventListener("click", event => {
        const action = event.target.closest("[data-page-action]")?.dataset.pageAction;
        if (!action || 전체페이지수 <= 1) return;
        const nextPage = action === "previous"
            ? (현재페이지 + 전체페이지수 - 2) % 전체페이지수 + 1
            : 현재페이지 % 전체페이지수 + 1;
        페이지표시(nextPage);
    });
}
for (const navigation of 글이동목록) {
    navigation.querySelector(".library-item-previous").addEventListener("click", () => 활동선택(현재글번호 - 1));
    navigation.querySelector(".library-item-next").addEventListener("click", () => 활동선택(현재글번호 + 1));
}

if (supabase) {
    const { data, error } = await supabase
        .from("research_activities")
        .select("activity_id,activity_field,activity_date,title,content,attachment_path,display_order,created_at")
        .in("activity_field", 분야탭목록.length ? 분야탭목록.map(tab => tab.dataset.activityField) : [activityRoot.dataset.activityField || document.body.dataset.activityField || "옥샘서재"])
        .order("activity_date", { ascending: false })
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: true });
    전체활동목록 = data || [];
    불러오기실패 = Boolean(error);
} else {
    불러오기실패 = true;
}
불러오는중 = false;
선택분야표시();
