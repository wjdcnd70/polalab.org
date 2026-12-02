import { supabase } from "./supabase-client.js";

const FIELDS = {
    law: {
        value: "입법",
        label: "입법 분야",
        headline: "정책들이 효과적이고 일관되게 집행되려면, 촘촘하게 법령으로 조문화되어야 합니다.",
        description: "적지 않은 법령 등이 헌법에 위반된다거나, 제대로 법령화되지 않은 채 집행되기도 합니다. 특히 지방분권화 시대에서 자치법령 등은 더 더욱 그렇습니다. 저희 연구소는 이 분야에 전문성을 갖고 대응하고자 합니다.",
        image: "/images/img_work_01.jpg"
    },
    education: {
        value: "교육",
        label: "교육 분야",
        headline: "새로운 분야, 새로운 정책, 새로운 법령 등이 널리 이해되어야 합니다.",
        description: "정책을 수립하고 집행하는 사람 못지 않게, 그 정책의 영향을 받는 사람들이나 기업, 기관들도 마찬가지입니다. 어려움과 낯섬, 불안의 장애를 알기 쉽고, 편하며 안정감을 갖도록 하고자 합니다.",
        image: "/images/img_work_02.jpg"
    },
    research: {
        value: "연구",
        label: "연구 분야",
        headline: "세상과 사람의 변화에 발맞추어 신속하게 흐름을 파악하고, 필요한 대응과 정책 방향을 모색합니다.",
        description: "어느 한 분야만의 접근만으로는 복잡한 현상을 파악하는 것조차 힘듭니다. 여러 분야들의 생생한 목소리를 경청하고, 올바른 방향을 잡고, 자료들을 마련하고자 합니다.",
        image: "/images/img_work_03.jpg"
    },
    other: {
        value: "기타",
        label: "기타",
        headline: "상사, 인권 등 신장을 위한 문화행사의 기획 및 개최, 관련 개인 및 단체 지원, 국제교류 및 연대활동 등을 합니다.",
        description: "",
        image: "/images/img_work_04.jpg"
    }
};

const requestedField = new URLSearchParams(window.location.search).get("field");
const fieldKey = Object.prototype.hasOwnProperty.call(FIELDS, requestedField) ? requestedField : "law";
const field = FIELDS[fieldKey];
const activityField = field.value;
const activityLabel = field.label;
document.body.dataset.activityField = activityField;
document.body.dataset.activityLabel = activityLabel;
document.title = `${activityLabel} | 사단법인 정책법령연구소`;

const fieldName = document.querySelector("#research-activity-field-name");
const fieldHeadline = document.querySelector("#research-activity-field-headline");
const fieldDescription = document.querySelector("#research-activity-field-description");
const fieldImage = document.querySelector("#research-activity-field-image");
const fieldHeading = document.querySelector("#research-activity-field-heading");
const fieldListPanel = document.querySelector("#research-activity-public-list-panel");
if (fieldName) fieldName.textContent = activityLabel;
if (fieldHeadline) fieldHeadline.textContent = field.headline;
if (fieldDescription) fieldDescription.textContent = field.description;
if (fieldImage) {
    fieldImage.src = field.image;
    fieldImage.alt = `${activityLabel} 활동`;
}
if (fieldHeading) fieldHeading.textContent = `${activityLabel} 활동정보`;
if (fieldListPanel) fieldListPanel.setAttribute("aria-label", `${activityLabel} 활동 목록`);
for (const link of document.querySelectorAll(".work-activity-field-nav a[data-field]")) {
    const selected = link.dataset.field === fieldKey;
    link.classList.toggle("checked", selected);
    if (selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
}

const status = document.querySelector("#research-activity-public-status");
if (status) status.textContent = `${activityLabel} 활동을 불러오는 중입니다.`;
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
if (pdfPreview) pdfPreview.title = `${activityLabel} 활동 PDF 미리보기`;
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
} else {
    error = new Error("Supabase 연결 설정이 없습니다.");
}

const activities = data || [];
if (error && !activities.length) {
    status.textContent = `${activityLabel} 활동을 불러오지 못했습니다.`;
} else if (!activities.length) {
    status.textContent = `등록된 ${activityLabel} 활동이 없습니다.`;
} else {
    status.hidden = true;
    browser.hidden = false;
    for (const activity of activities) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = activity.title;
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
