import { supabase } from "./supabase-client.js";

const panel = document.querySelector("#press-panel") || document;
const status = panel.querySelector("#research-activity-public-status");
const browser = panel.querySelector("#research-activity-public");
const list = panel.querySelector("#research-activity-public-list");
const detail = panel.querySelector("#research-activity-public-detail");
const title = panel.querySelector("#research-activity-public-title");
const previewFrame = panel.querySelector("#press-news-preview-frame");
const previewZoom = panel.querySelector("#press-news-preview-zoom");
if (!status || !browser || !list || !detail || !title || !previewFrame || !previewZoom) {
    throw new Error("언론보도 패널 구성을 찾을 수 없습니다.");
}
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
        const 페이지이동목록 = Array.from(browser.querySelectorAll(".library-list-pagination"));
        const 글이동목록 = Array.from(browser.querySelectorAll(".library-list-navigation"));
        const 페이지크기 = 페이지이동목록.length ? 10 : articles.length;
        const 페이지수 = Math.ceil(articles.length / 페이지크기);
        let 현재페이지 = 1;
        let 현재글 = 0;

        function 글선택하기(번호) {
            현재글 = 번호;
            const article = articles[번호];
            const articleUrl = getArticleUrl(article.content);
            for (const button of list.querySelectorAll("button")) {
                button.setAttribute("aria-pressed", String(Number(button.dataset.articleIndex) === 번호));
            }
            for (const 이동도구 of 글이동목록) {
                이동도구.querySelector(".library-item-current").textContent = String(번호 + 1);
            }
            title.textContent = article.title;
            title.href = articleUrl;
            previewFrame.title = `${article.title} 언론보도 미리보기`;
            previewFrame.src = articleUrl;
            detail.hidden = false;
        }

        function 페이지표시하기(페이지, 선택글 = (페이지 - 1) * 페이지크기) {
            if (페이지 < 1 || 페이지 > 페이지수) return;
            현재페이지 = 페이지;
            const 시작 = (페이지 - 1) * 페이지크기;
            list.replaceChildren();
            for (const [간격, article] of articles.slice(시작, 시작 + 페이지크기).entries()) {
                const item = document.createElement("li");
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = article.title;
                button.title = article.title;
                button.setAttribute("aria-label", article.title);
                button.dataset.articleIndex = String(시작 + 간격);
                button.setAttribute("aria-pressed", "false");
                button.addEventListener("click", () => 글선택하기(시작 + 간격));
                item.append(button);
                list.append(item);
            }

            for (const 이동도구 of 페이지이동목록) {
                이동도구.querySelectorAll(".library-pagination__page").forEach((button, 인덱스) => {
                    const 번호 = (페이지 + 페이지수 + 인덱스 - 2) % 페이지수 + 1;
                    button.hidden = 페이지수 === 2 && 인덱스 === (페이지 === 1 ? 0 : 2);
                    button.dataset.page = String(번호);
                    if (번호 === 페이지) {
                        const 현재페이지표시 = document.createElement("span");
                        현재페이지표시.className = "library-pagination__current-page";
                        현재페이지표시.textContent = String(번호);
                        const 전체페이지표시 = document.createElement("span");
                        전체페이지표시.className = "library-pagination__total-pages";
                        전체페이지표시.textContent = String(페이지수);
                        button.replaceChildren(현재페이지표시, document.createTextNode(" / "), 전체페이지표시);
                        button.setAttribute("aria-current", "page");
                    } else {
                        button.textContent = String(번호);
                        button.removeAttribute("aria-current");
                    }
                    button.setAttribute("aria-label", 번호 === 페이지 ? `전체 ${페이지수} 페이지 중 ${번호} 페이지` : `${번호} 페이지`);
                });
            }
            list.children[선택글 - 시작]?.querySelector("button")?.click();
        }

        function 글이동하기(이동할번호) {
            const 번호 = (이동할번호 + articles.length) % articles.length;
            const 페이지 = Math.floor(번호 / 페이지크기) + 1;
            if (페이지 !== 현재페이지) {
                페이지표시하기(페이지, 번호);
            } else {
                list.children[번호 % 페이지크기]?.querySelector("button")?.click();
            }
        }

        if (페이지수 > 1) {
            for (const 이동도구 of 페이지이동목록) {
                const 번호목록 = 이동도구.querySelector(".library-pagination__pages");
                이동도구.querySelector('[data-page-action="previous"]')?.addEventListener("click", () => 페이지표시하기((현재페이지 + 페이지수 - 2) % 페이지수 + 1));
                이동도구.querySelector('[data-page-action="next"]')?.addEventListener("click", () => 페이지표시하기(현재페이지 % 페이지수 + 1));
                for (let 자리 = 0; 자리 < 3; 자리++) {
                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "library-pagination__page";
                    button.setAttribute("aria-controls", list.id);
                    button.addEventListener("click", () => 페이지표시하기(Number(button.dataset.page), Math.min((Number(button.dataset.page) - 1) * 페이지크기 + 현재글 % 페이지크기, articles.length - 1)));
                    번호목록.append(button);
                }
                이동도구.hidden = false;
            }
        }

        for (const 이동도구 of 글이동목록) {
            이동도구.querySelector(".library-item-total").textContent = String(articles.length);
            이동도구.querySelector(".library-item-previous").addEventListener("click", () => 글이동하기(현재글 - 1));
            이동도구.querySelector(".library-item-next").addEventListener("click", () => 글이동하기(현재글 + 1));
            이동도구.hidden = false;
        }

        페이지표시하기(1);
    }
}
