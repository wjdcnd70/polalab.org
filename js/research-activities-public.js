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

const status = document.querySelector("#research-activity-public-status");
const browser = document.querySelector("#research-activity-public");
const list = document.querySelector("#research-activity-public-list");
const detail = document.querySelector("#research-activity-public-detail");
const title = document.querySelector("#research-activity-public-title");
const content = document.querySelector("#research-activity-public-content");
const attachment = document.querySelector("#research-activity-public-attachment");
const pdfPreview = document.querySelector("#research-activity-public-pdf");
const photoPreview = document.querySelector("#research-activity-public-photo");
const pdfTools = document.querySelector("#research-activity-public-pdf-tools");
const pdfOpenLink = document.querySelector("#research-activity-public-pdf-open");
const pdfDownloadLink = document.querySelector("#research-activity-public-pdf-download");
const sourceLink = document.querySelector("#research-activity-public-source-link");
const activityField = document.body.dataset.activityField || "정책·법령 연구";
const activityLabel = document.body.dataset.activityLabel || `${activityField} 분야`;
const activityKind = document.body.dataset.activityKind || "활동";
let attachmentPreviewGeneration = 0;

function getPublicUrl(path) {
    if (path.startsWith("/")) return new URL(path, window.location.origin).href;
    if (/^https?:\/\//i.test(path)) return path;
    return supabase.storage.from("research-activity-assets").getPublicUrl(path).data.publicUrl;
}

function getFallbackActivities() {
    const fallbackData = document.querySelector("#research-activity-fallback-data")?.textContent;
    if (!fallbackData) return [];
    try {
        return JSON.parse(fallbackData);
    } catch {
        return [];
    }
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

let data = null;
let error = null;
if (supabase) {
    ({ data, error } = await supabase
        .from("research_activities")
        .select("activity_id,activity_date,title,content,attachment_path,display_order")
        .eq("activity_field", activityField)
        .order("activity_date", { ascending: false })
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: true }));
}

const activities = data?.length ? data : getFallbackActivities();
if (error && !activities.length) {
    status.textContent = `${activityLabel} ${activityKind}을 불러오지 못했습니다.`;
} else if (!activities.length) {
    status.textContent = `등록된 ${activityLabel} ${activityKind}이 없습니다.`;
} else {
    status.hidden = true;
    browser.hidden = false;
    const 페이지이동목록 = Array.from(browser.querySelectorAll(".library-list-pagination"));
    const 페이지크기 = 페이지이동목록.length ? 10 : activities.length;
    const 페이지수 = Math.ceil(activities.length / 페이지크기);
    const 글이동목록 = Array.from(browser.querySelectorAll(".library-list-navigation"));
    let 현재페이지 = 1;
    let 현재글 = 0;

    function 글이동하기(이동할번호) {
        const 번호 = (이동할번호 + activities.length) % activities.length;
        const 페이지 = Math.floor(번호 / 페이지크기) + 1;
        if (페이지 !== 현재페이지) {
            목록표시(페이지, 번호);
        } else {
            list.children[번호 % 페이지크기]?.querySelector("button")?.click();
        }
    }

    function 목록표시(페이지, 선택할글 = (페이지 - 1) * 페이지크기) {
        if (페이지 < 1 || 페이지 > 페이지수) return;
        현재페이지 = 페이지;
        const 시작 = (페이지 - 1) * 페이지크기;
        list.replaceChildren();

        for (const [인덱스, activity] of activities.slice(시작, 시작 + 페이지크기).entries()) {
            const item = document.createElement("li");
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = activity.title;
            button.title = activity.title;
            button.setAttribute("aria-label", activity.title);
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", () => {
                현재글 = 시작 + 인덱스;
                if (글이동목록.length) {
                    for (const 이동도구 of 글이동목록) {
                        이동도구.querySelector(".library-item-current").textContent = String(현재글 + 1);
                    }
                }
                renderActivity(activity, button);
            });
            item.append(button);
            list.append(item);
        }

        for (const 이동도구 of 페이지이동목록) {
            이동도구.querySelectorAll(".library-pagination__page").forEach((버튼, 인덱스) => {
                const 번호 = (페이지 + 페이지수 + 인덱스 - 2) % 페이지수 + 1;
                버튼.hidden = 페이지수 === 2 && 인덱스 === (페이지 === 1 ? 0 : 2);
                버튼.dataset.page = String(번호);
                if (번호 === 페이지) {
                    const 현재페이지표시 = document.createElement("span");
                    현재페이지표시.className = "library-pagination__current-page";
                    현재페이지표시.textContent = String(번호);
                    const 전체페이지표시 = document.createElement("span");
                    전체페이지표시.className = "library-pagination__total-pages";
                    전체페이지표시.textContent = String(페이지수);
                    버튼.replaceChildren(현재페이지표시, document.createTextNode(" / "), 전체페이지표시);
                } else {
                    버튼.textContent = String(번호);
                }
                버튼.setAttribute("aria-label", 번호 === 페이지 ? `전체 ${페이지수} 페이지 중 ${번호} 페이지` : `${번호} 페이지`);
                if (번호 === 페이지) {
                    버튼.setAttribute("aria-current", "page");
                } else {
                    버튼.removeAttribute("aria-current");
                }
            });
        }
        list.children[선택할글 - 시작]?.querySelector("button")?.click();
    }

    function 페이지이동하기(페이지) {
        if (페이지 === 현재페이지) return;
        const 시작 = (페이지 - 1) * 페이지크기;
        const 선택할글 = Math.min(시작 + 현재글 % 페이지크기, activities.length - 1);
        목록표시(페이지, 선택할글);
    }

    if (페이지수 > 1) {
        for (const 이동도구 of 페이지이동목록) {
            const 번호목록 = 이동도구.querySelector(".library-pagination__pages");
            이동도구.querySelector('[data-page-action="previous"]')?.addEventListener("click", () => 페이지이동하기((현재페이지 + 페이지수 - 2) % 페이지수 + 1));
            이동도구.querySelector('[data-page-action="next"]')?.addEventListener("click", () => 페이지이동하기(현재페이지 % 페이지수 + 1));
            for (let 자리 = 0; 자리 < 3; 자리++) {
                const 버튼 = document.createElement("button");
                버튼.type = "button";
                버튼.className = "library-pagination__page";
                버튼.setAttribute("aria-controls", list.id);
                버튼.addEventListener("click", () => {
                    페이지이동하기(Number(버튼.dataset.page));
                    번호목록.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
                });
                번호목록.append(버튼);
            }
            이동도구.hidden = false;
        }
    }

    if (글이동목록.length) {
        for (const 이동도구 of 글이동목록) {
            이동도구.querySelector(".library-item-total").textContent = String(activities.length);
            이동도구.querySelector(".library-item-previous").addEventListener("click", () => 글이동하기(현재글 - 1));
            이동도구.querySelector(".library-item-next").addEventListener("click", () => 글이동하기(현재글 + 1));
            이동도구.hidden = false;
        }
    }

    목록표시(1);
}
