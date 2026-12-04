import { supabase } from "./supabase-client.js";

const status = document.querySelector("#research-activity-public-status");
const browser = document.querySelector("#research-activity-public");
const list = document.querySelector("#research-activity-public-list");
const detail = document.querySelector("#research-activity-public-detail");
const title = document.querySelector("#research-activity-public-title");
const previewFrame = document.querySelector("#press-news-preview-frame");
const previewUrl = document.querySelector("#press-news-preview-url");
const previewZoom = document.querySelector("#press-news-preview-zoom");
const activityField = document.body.dataset.activityField || "언론보도";

function updatePreviewZoom() {
    previewFrame.style.zoom = String(Number(previewZoom.value) / 100);
}

updatePreviewZoom();
previewZoom.addEventListener("change", updatePreviewZoom);

function getArticleUrl(value) {
    const rawValue = value?.trim();
    if (!rawValue) return "";

    try {
        const candidate = /^https?:\/\//i.test(rawValue) || rawValue.startsWith("/")
            ? rawValue
            : `https://${rawValue}`;
        const url = new URL(candidate, window.location.origin);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

previewFrame.addEventListener("load", () => {
    try {
        const previewDocument = previewFrame.contentDocument;
        const previewWindow = previewFrame.contentWindow;
        previewDocument.addEventListener("click", event => {
            const link = event.target?.closest?.("a[href]");
            if (!link || link.hasAttribute("download")) return;

            const destination = new URL(link.href, previewWindow.location.href);
            if (destination.origin === window.location.origin && link.target && link.target !== "_self") {
                link.target = previewFrame.name;
            }
        }, true);
    } catch {
        // Cross-origin pages retain normal iframe navigation behavior.
    }
});

let data = null;
let error = null;
if (supabase) {
    ({ data, error } = await supabase
        .from("research_activities")
        .select("activity_id,activity_date,title,content,display_order")
        .eq("activity_field", activityField)
        .order("activity_date", { ascending: false })
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: true }));
}

if (error) {
    status.textContent = "언론보도 목록을 불러오지 못했습니다.";
} else if (!data?.length) {
    status.textContent = "등록된 언론보도가 없습니다.";
} else {
    const articles = data.filter(article => getArticleUrl(article.content));
    if (!articles.length) {
        status.textContent = "미리보기할 사이트 주소가 등록된 언론보도가 없습니다.";
    } else {
        status.hidden = true;
        browser.hidden = false;

        for (const article of articles) {
            const item = document.createElement("li");
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = article.title;
            button.title = article.title;
            button.setAttribute("aria-label", article.title);
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", () => {
                for (const otherButton of list.querySelectorAll("button")) {
                    otherButton.setAttribute("aria-pressed", String(otherButton === button));
                }
                const articleUrl = getArticleUrl(article.content);
                title.textContent = article.title;
                title.href = articleUrl;
                previewUrl.textContent = article.content.trim();
                previewUrl.title = article.content.trim();
                previewFrame.title = `${article.title} 언론보도 미리보기`;
                previewFrame.src = articleUrl;
                detail.hidden = false;
            });
            item.append(button);
            list.append(item);
        }

        list.querySelector("button")?.click();
    }
}
