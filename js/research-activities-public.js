import { supabase } from "./supabase-client.js";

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
const pdfPreviousButton = document.querySelector("#research-activity-public-pdf-previous");
const pdfNextButton = document.querySelector("#research-activity-public-pdf-next");
const pdfPageInput = document.querySelector("#research-activity-public-pdf-page");
const pdfOpenLink = document.querySelector("#research-activity-public-pdf-open");
const pdfDownloadLink = document.querySelector("#research-activity-public-pdf-download");
let attachmentPreviewGeneration = 0;
let selectedPdfUrl = "";
let currentPdfPage = 1;

function getPublicUrl(path) {
    if (/^https?:\/\//i.test(path)) return path;
    return supabase.storage.from("research-activity-assets").getPublicUrl(path).data.publicUrl;
}

function getShortTitle(value) {
    const characters = Array.from(value || "");
    return characters.length > 20 ? `${characters.slice(0, 19).join("")}…` : value;
}

function goToPdfPage(value) {
    if (!selectedPdfUrl) return;
    const page = Number.parseInt(value, 10);
    if (!Number.isInteger(page) || page < 1) {
        pdfPageInput.value = String(currentPdfPage);
        return;
    }
    currentPdfPage = page;
    pdfPageInput.value = String(page);
    pdfPreviousButton.disabled = page === 1;
    pdfPreview.src = `${selectedPdfUrl}#page=${page}&toolbar=1&navpanes=0`;
}

pdfPreviousButton.addEventListener("click", () => goToPdfPage(currentPdfPage - 1));
pdfNextButton.addEventListener("click", () => goToPdfPage(currentPdfPage + 1));
pdfPageInput.addEventListener("change", () => goToPdfPage(pdfPageInput.value));

function showPdfPreview(url, filename) {
    photoPreview.hidden = true;
    selectedPdfUrl = url;
    currentPdfPage = 1;
    goToPdfPage(1);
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
    selectedPdfUrl = "";
    currentPdfPage = 1;
    pdfPageInput.value = "1";
    pdfPreviousButton.disabled = true;
    pdfOpenLink.removeAttribute("href");
    pdfDownloadLink.removeAttribute("href");
    pdfDownloadLink.removeAttribute("download");

    title.textContent = activity.title;
    content.textContent = activity.content || "";
    detail.hidden = false;
    attachment.hidden = false;

    const attachmentPath = activity.attachment_path;
    const attachmentUrl = getPublicUrl(attachmentPath);
    const filePath = attachmentPath.split(/[?#]/, 1)[0].toLowerCase();
    if (filePath.endsWith(".pdf")) {
        showPdfPreview(attachmentUrl, `${activity.title}.pdf`);
    } else {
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

if (!supabase) {
    status.textContent = "입법 분야 활동을 불러오지 못했습니다.";
} else {
    const { data, error } = await supabase
        .from("research_activities")
        .select("activity_id,activity_date,title,content,attachment_path,display_order")
        .eq("activity_field", "입법")
        .order("activity_date", { ascending: false })
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: true });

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
