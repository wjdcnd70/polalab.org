import { supabase } from "./supabase-client.js";

const status = document.querySelector("#research-activity-public-status");
const browser = document.querySelector("#research-activity-public");
const list = document.querySelector("#research-activity-public-list");
const detail = document.querySelector("#research-activity-public-detail");
const cover = document.querySelector("#research-activity-public-cover");
const title = document.querySelector("#research-activity-public-title");
const content = document.querySelector("#research-activity-public-content");
const attachment = document.querySelector("#research-activity-public-attachment");
const pdfPreview = document.querySelector("#research-activity-public-pdf");
const photoPreview = document.querySelector("#research-activity-public-photo");
const pdfTools = document.querySelector("#research-activity-public-pdf-tools");
const pdfOpenLink = document.querySelector("#research-activity-public-pdf-open");
const pdfDownloadLink = document.querySelector("#research-activity-public-pdf-download");
const DEFAULT_ATTACHMENT_URL = "/output/pdf/research-activity-default.pdf";
let attachmentPreviewGeneration = 0;

function getPublicUrl(path) {
    if (!path) return DEFAULT_ATTACHMENT_URL;
    if (/^https?:\/\//i.test(path)) return path;
    return supabase.storage.from("research-activity-assets").getPublicUrl(path).data.publicUrl;
}

function getShortTitle(value) {
    const characters = Array.from(value || "");
    return characters.length > 20 ? `${characters.slice(0, 19).join("")}…` : value;
}

function showPdfPreview(url, filename) {
    photoPreview.hidden = true;
    pdfPreview.src = `${url}#toolbar=1&navpanes=0`;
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
    pdfPreview.src = "about:blank";
    photoPreview.hidden = true;
    photoPreview.onerror = null;
    photoPreview.removeAttribute("src");
    pdfTools.hidden = true;
    pdfOpenLink.removeAttribute("href");
    pdfDownloadLink.removeAttribute("href");
    pdfDownloadLink.removeAttribute("download");

    cover.src = getPublicUrl(activity.cover_image_path);
    cover.alt = `${activity.title} 첫 페이지 이미지`;
    title.textContent = activity.title;
    content.textContent = activity.content || "";
    detail.hidden = false;
    attachment.hidden = false;

    const attachmentPath = activity.attachment_path || DEFAULT_ATTACHMENT_URL;
    const attachmentUrl = getPublicUrl(attachmentPath);
    const filePath = attachmentPath.split(/[?#]/, 1)[0].toLowerCase();
    if (filePath.endsWith(".pdf")) {
        showPdfPreview(attachmentUrl, `${activity.title}.pdf`);
    } else {
        photoPreview.alt = `${activity.title} 활동 사진`;
        photoPreview.onerror = () => {
            if (previewGeneration === attachmentPreviewGeneration) {
                photoPreview.onerror = null;
                showPdfPreview(DEFAULT_ATTACHMENT_URL, "연구소 활동 기본 미리보기.pdf");
            }
        };
        photoPreview.hidden = false;
        photoPreview.src = attachmentUrl;
    }
}

if (!supabase) {
    status.textContent = "입법 분야 활동을 불러오지 못했습니다.";
} else {
    const { data, error } = await supabase
        .from("research_activities")
        .select("activity_id,activity_date,cover_image_path,title,content,attachment_path,display_order")
        .eq("activity_field", "입법")
        .order("activity_date", { ascending: false })
        .order("display_order", { ascending: true });

    if (error) {
        status.textContent = "입법 분야 활동을 불러오지 못했습니다.";
    } else if (!data?.length) {
        status.textContent = "등록된 입법 분야 활동이 없습니다.";
    } else {
        status.hidden = true;
        browser.hidden = false;
        for (const activity of data) {
            const item = document.createElement("li");
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = getShortTitle(activity.title);
            button.title = activity.title;
            button.setAttribute("aria-label", activity.title);
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", () => renderActivity(activity, button));
            item.append(button);
            list.append(item);
        }
        const firstButton = list.querySelector("button");
        if (firstButton) firstButton.click();
    }
}
