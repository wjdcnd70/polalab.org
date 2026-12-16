import { supabase } from "./supabase-client.js";

const DEFAULT_MEMBER_PHOTO = "/images/default-member.svg";
const DEFAULT_RESEARCH_ACTIVITY_ATTACHMENT_URL = "/output/pdf/research-activity-default.pdf";
const PRODUCTION_SITE_ORIGIN = "https://polalab-org.pages.dev";
const status = document.querySelector("#member-edit-status");
const loginForm = document.querySelector("#member-edit-login");
const loginNotice = document.querySelector("#member-edit-login-notice");
const logoutButton = document.querySelector("#member-edit-logout");
const profileManagement = document.querySelector("#member-profile-management");
const profileForm = document.querySelector("#member-profile-form");
const profileSelectorWrap = document.querySelector("#member-profile-selector-wrap");
const profileSelector = document.querySelector("#member-profile-selector");
const profileListWindow = document.querySelector("#member-profile-list-window");
const addButton = document.querySelector("#member-profile-add");
const deleteButton = document.querySelector("#member-profile-delete");
const emailInput = document.querySelector("#member-profile-email");
const adminRoleWrap = document.querySelector("#member-profile-admin-wrap");
const adminRoleInput = document.querySelector("#member-profile-is-admin");
const orderControls = document.querySelector("#member-profile-order-controls");
const moveUpButton = document.querySelector("#member-profile-move-up");
const moveDownButton = document.querySelector("#member-profile-move-down");
const saveButton = document.querySelector("#member-profile-save");
const photoPreview = document.querySelector("#member-profile-photo-preview");
const message = document.querySelector("#member-profile-message");
const adminMenu = document.querySelector("#member-admin-menu");
const adminProfileView = document.querySelector("#member-admin-profile-view");
const adminDonationView = document.querySelector("#member-admin-donation-view");
const adminResearchView = document.querySelector("#member-admin-research-view");
const adminSmtpView = document.querySelector("#member-admin-smtp-view");
const smtpAuthTestForm = document.querySelector("#smtp-auth-test-form");
const smtpAuthTestPassword = document.querySelector("#smtp-auth-test-password");
const smtpAuthTestStatus = document.querySelector("#smtp-auth-test-status");
const memberEditMain = document.querySelector(".member-edit-main");
const donationUsageStatus = document.querySelector("#donation-usage-status");
const donationUsageList = document.querySelector("#donation-usage-list");
const donationUsageForm = document.querySelector("#donation-usage-form");
const donationUsageYear = document.querySelector("#donation-usage-year");
const donationUsagePdf = document.querySelector("#donation-usage-pdf");
const researchActivityForm = document.querySelector("#research-activity-form");
const researchActivityDate = document.querySelector("#research-activity-date");
const researchActivityField = document.querySelector("#research-activity-field");
const adminPagePreviewFrame = document.querySelector("#admin-page-preview-frame");
const adminPagePreviewZoom = document.querySelector("#admin-page-preview-zoom");
const researchActivityTitle = document.querySelector("#research-activity-title");
const researchActivityContent = document.querySelector("#research-activity-content");
const researchActivityAttachment = document.querySelector("#research-activity-attachment");
const researchActivityAttachmentButton = document.querySelector("#research-activity-attachment-button");
const researchActivityAttachmentName = document.querySelector("#research-activity-attachment-name");
const researchActivityFileStatus = document.querySelector("#research-activity-file-status");
const researchActivityStatus = document.querySelector("#research-activity-status");
const researchActivityListStatus = document.querySelector("#research-activity-list-status");
const researchActivityList = document.querySelector("#research-activity-list");
const researchActivityRefreshButton = document.querySelector("#research-activity-refresh");
const researchActivitySaveButton = document.querySelector("#research-activity-save");
function getTodayDateValue() {
    const parts = new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}
researchActivityDate.value = getTodayDateValue();
const adminMenuButtons = [...document.querySelectorAll("[data-admin-view]")];

let profiles = [];
let activeProfile = null;
let activeUser = null;
let access = null;
let loginAllowed = false;
let creatingProfile = false;
let adminApiAvailable = false;
let adminApiError = "";
let orderDirty = false;
let researchActivities = [];
let editingResearchActivity = null;

function setStatus(value) {
    status.textContent = value;
}

function canEdit() {
    return Boolean(access?.is_admin || access?.member_id);
}

async function showAdminView(view) {
    if (!access?.is_admin) return;
    const showDonationUsage = view === "donation-usage";
    const showResearchActivities = view === "research-activities";
    const showSmtpTest = view === "smtp-test";
    memberEditMain.classList.toggle("member-edit-main--research", showResearchActivities);
    adminMenu.hidden = false;
    adminProfileView.hidden = showDonationUsage || showResearchActivities || showSmtpTest;
    adminDonationView.hidden = !showDonationUsage;
    adminResearchView.hidden = !showResearchActivities;
    adminSmtpView.hidden = !showSmtpTest;
    for (const button of adminMenuButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.adminView === view));
    }
    if (showDonationUsage) await loadDonationUsageReports();
    if (showResearchActivities) {
        await loadResearchActivityFields();
        updateAdminPagePreview(researchActivityField.value || "정책·법령 연구");
        await loadResearchActivities({ activityField: researchActivityField.value || "정책·법령 연구" });
    }
}

async function loadDonationUsageReports() {
    donationUsageStatus.textContent = "기부금 활용실적을 불러오고 있습니다.";
    donationUsageList.replaceChildren();
    donationUsageForm.hidden = !access?.is_admin;
    const { data, error } = await supabase
        .from("donation_usage_reports")
        .select("report_year,statement_pdf_path")
        .order("report_year", { ascending: false });
    if (error) {
        donationUsageStatus.textContent = `기부금 활용실적을 불러오지 못했습니다: ${error.message}`;
        return;
    }
    donationUsageStatus.textContent = data?.length ? "연도를 선택해 PDF 명세서를 열 수 있습니다." : "등록된 기부금 활용실적이 없습니다.";
    for (const report of data) {
        const item = document.createElement("li");
        item.className = "donation-usage-item";
        const link = document.createElement("a");
        link.href = /^https?:\/\//i.test(report.statement_pdf_path)
            ? report.statement_pdf_path
            : supabase.storage.from("donation-usage-reports").getPublicUrl(report.statement_pdf_path).data.publicUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `${report.report_year}년 기부금 활용실적 PDF`;
        item.append(link);
        if (access?.is_admin) {
            const removeButton = document.createElement("button");
            removeButton.className = "donation-usage-delete";
            removeButton.type = "button";
            removeButton.textContent = "삭제";
            removeButton.setAttribute("aria-label", `${report.report_year}년 기부금 활용실적 삭제`);
            removeButton.addEventListener("click", () => deleteDonationUsageReport(report));
            item.append(removeButton);
        }
        donationUsageList.append(item);
    }
}

donationUsageForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!access?.is_admin || !supabase) return;
    const year = Number(donationUsageYear.value);
    const file = donationUsagePdf.files[0];
    if (!Number.isInteger(year) || year < 1900 || year > 9999) {
        donationUsageStatus.textContent = "해당년도를 올바르게 입력해 주세요.";
        return;
    }
    if (!file || (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf")) {
        donationUsageStatus.textContent = "PDF 명세서 파일을 선택해 주세요.";
        return;
    }
    if (file.size > 20 * 1024 * 1024) {
        donationUsageStatus.textContent = "PDF 파일은 20MB 이하로 선택해 주세요.";
        return;
    }

    const submit = donationUsageForm.querySelector("button[type=submit]");
    submit.disabled = true;
    donationUsageStatus.textContent = `${year}년 실적을 추가하고 있습니다.`;
    const path = `${year}/${crypto.randomUUID()}.pdf`;
    let uploaded = false;
    try {
        const { data: existingReport, error: lookupError } = await supabase
            .from("donation_usage_reports")
            .select("report_year")
            .eq("report_year", year)
            .maybeSingle();
        if (lookupError) throw lookupError;
        if (existingReport) {
            donationUsageStatus.textContent = `${year}년 실적이 이미 등록되어 있습니다. 중복 등록은 할 수 없습니다.`;
            return;
        }

        const { error: uploadError } = await supabase.storage
            .from("donation-usage-reports")
            .upload(path, file, { contentType: "application/pdf", upsert: false });
        if (uploadError) throw uploadError;
        uploaded = true;
        const { error: insertError } = await supabase.from("donation_usage_reports").insert({
            report_year: year,
            statement_pdf_path: path
        });
        if (insertError) throw insertError;
        donationUsageForm.reset();
        await loadDonationUsageReports();
        donationUsageStatus.textContent = `${year}년 기부금 활용실적을 추가했습니다.`;
    } catch (error) {
        if (uploaded) await supabase.storage.from("donation-usage-reports").remove([path]);
        donationUsageStatus.textContent = error.code === "23505"
            ? `${year}년 실적이 이미 등록되어 있습니다. 중복 등록은 할 수 없습니다.`
            : `추가하지 못했습니다: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});

async function deleteDonationUsageReport(report) {
    if (!access?.is_admin || !supabase) return;
    if (!window.confirm(`${report.report_year}년 기부금 활용실적을 삭제할까요? PDF 파일과 목록에서 모두 제거됩니다.`)) return;
    donationUsageStatus.textContent = `${report.report_year}년 실적을 삭제하고 있습니다.`;
    const { error } = await supabase.from("donation_usage_reports").delete().eq("report_year", report.report_year);
    if (error) {
        donationUsageStatus.textContent = `삭제하지 못했습니다: ${error.message}`;
        return;
    }
    const storageError = /^https?:\/\//i.test(report.statement_pdf_path)
        ? null
        : (await supabase.storage.from("donation-usage-reports").remove([report.statement_pdf_path])).error;
    await loadDonationUsageReports();
    donationUsageStatus.textContent = storageError
        ? `목록은 삭제했지만 PDF 파일 삭제에 실패했습니다: ${storageError.message}`
        : `${report.report_year}년 기부금 활용실적을 삭제했습니다.`;
}

const RESEARCH_ACTIVITY_MIME_BY_EXTENSION = new Map([
    ["pdf", "application/pdf"],
    ["jpg", "image/jpeg"],
    ["jpeg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
    ["gif", "image/gif"]
]);
const RESEARCH_ACTIVITY_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const RESEARCH_ACTIVITY_FILE_TYPES = new Set(["application/pdf", ...RESEARCH_ACTIVITY_IMAGE_TYPES]);
let RESEARCH_ACTIVITY_FIELDS = new Set(["정책·법령 연구", "공익활동", "기타", "언론보도", "옥샘서재"]);
const ADMIN_PAGE_BY_FIELD = new Map([
	["정책·법령 연구", "/work.html"],
	["공익활동", "/work.html#field-public-interest"],
    ["기타", "/work.html#field-other"],
    ["언론보도", "/news.html"],
    ["옥샘서재", "/news.html#field-oksam"]
]);
const RESEARCH_ACTIVITY_MAX_FILE_SIZE = 20 * 1024 * 1024;

async function loadResearchActivityFields() {
    if (!supabase) return;
    const { data, error } = await supabase
        .from("site_content_categories")
        .select("category_label")
        .order("display_order", { ascending: true });
    if (error || !data?.length) return;

    const categoryLabels = data
        .map(category => category.category_label?.trim())
        .filter(Boolean);
    if (!categoryLabels.length) return;

    const selectedField = researchActivityField.value;
    researchActivityField.replaceChildren(...categoryLabels.map(label => {
        const option = document.createElement("option");
        option.value = label;
        option.textContent = label;
        return option;
    }));
    RESEARCH_ACTIVITY_FIELDS = new Set(categoryLabels);
    researchActivityField.value = categoryLabels.includes(selectedField) ? selectedField : categoryLabels[0];
}

function createAdminPagePreview(frame, pages, fallbackKey) {
    let activePagePath = "";
    let previewContentObserver = null;
    let previewMutationObserver = null;
    frame.name = frame.name || "admin-site-preview";
    const updatePreviewZoom = () => {
        const scale = Number(adminPagePreviewZoom.value) / 100;
        frame.style.zoom = String(scale);
    };
    updatePreviewZoom();
    adminPagePreviewZoom.addEventListener("change", updatePreviewZoom);
    frame.addEventListener("load", () => {
        try {
            const previewDocument = frame.contentDocument;
            const previewWindow = frame.contentWindow;
            previewContentObserver?.disconnect();
            previewMutationObserver?.disconnect();
            previewDocument.documentElement.style.overflow = "hidden";
            if (previewDocument.body) previewDocument.body.style.overflow = "hidden";
            let resizeScheduled = false;
            const updateFrameHeight = () => {
                if (resizeScheduled) return;
                resizeScheduled = true;
                previewWindow.requestAnimationFrame(() => {
                    resizeScheduled = false;
                    const documentElement = previewDocument.documentElement;
                    const body = previewDocument.body;
                    const contentHeight = Math.max(
                        documentElement?.scrollHeight || 0,
                        documentElement?.offsetHeight || 0,
                        body?.scrollHeight || 0,
                        body?.offsetHeight || 0,
                        1
                    );
                    const currentHeight = Number.parseFloat(frame.style.height) || 0;
                    if (Math.abs(contentHeight - currentHeight) > 1) {
                        frame.style.height = `${contentHeight}px`;
                    }
                });
            };
            updateFrameHeight();
            previewDocument.addEventListener("load", updateFrameHeight, true);
            if (typeof ResizeObserver !== "undefined" && previewDocument.documentElement) {
                previewContentObserver = new ResizeObserver(updateFrameHeight);
                previewContentObserver.observe(previewDocument.documentElement);
                if (previewDocument.body) previewContentObserver.observe(previewDocument.body);
            }
            if (typeof MutationObserver !== "undefined" && previewDocument.documentElement) {
                previewMutationObserver = new MutationObserver(updateFrameHeight);
                previewMutationObserver.observe(previewDocument.documentElement, {
                    attributes: true,
                    childList: true,
                    characterData: true,
                    subtree: true
                });
            }
            previewDocument.addEventListener("click", event => {
                const link = event.target?.closest?.("a[href]");
                if (!link || link.hasAttribute("download")) return;
                const destination = new URL(link.href, previewWindow.location.href);
                if (destination.origin !== window.location.origin) return;
                if (link.target && link.target !== "_self" && link.target !== frame.name) {
                    link.target = frame.name;
                }
            }, true);
            const currentPath = previewWindow.location.pathname;
            activePagePath = currentPath;
        } catch {
            // Cross-origin destinations keep their own navigation behavior.
        }
    });
    const render = (key = fallbackKey, forceReload = false) => {
        const previewKey = pages.has(key) ? key : fallbackKey;
        const pagePath = pages.get(previewKey);
        if (!forceReload && activePagePath === pagePath) return;
        activePagePath = pagePath;
        frame.src = forceReload ? `${pagePath}?preview=${Date.now()}` : pagePath;
    };
    return render;
}
const updateAdminPagePreview = createAdminPagePreview(
    adminPagePreviewFrame,
    ADMIN_PAGE_BY_FIELD,
    "정책·법령 연구"
);

function getResearchActivityFileMime(file, allowedTypes) {
    const fileMime = file.type.toLowerCase();
    if (allowedTypes.has(fileMime)) return fileMime;
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    const inferredMime = RESEARCH_ACTIVITY_MIME_BY_EXTENSION.get(extension);
    return allowedTypes.has(inferredMime) ? inferredMime : "";
}

function getResearchActivityFileUrl(path) {
    return /^https?:\/\//i.test(path)
        ? path
        : supabase.storage.from("research-activity-assets").getPublicUrl(path).data.publicUrl;
}

function renderResearchActivities() {
    researchActivityList.replaceChildren();
    for (const activity of researchActivities) {
        const item = document.createElement("li");
        item.className = "research-activity-item";

        const details = document.createElement("div");
        details.className = "research-activity-item__details";
        const title = document.createElement("strong");
        title.className = "research-activity-item__title";
        title.textContent = activity.title;
        details.append(title);

        const actions = document.createElement("div");
        actions.className = "research-activity-item__actions";
        const editButton = document.createElement("button");
        editButton.className = "research-activity-item__button";
        editButton.type = "button";
        editButton.textContent = "수정";
        editButton.addEventListener("click", () => editResearchActivity(activity));
        const deleteButton = document.createElement("button");
        deleteButton.className = "research-activity-item__button research-activity-item__button--delete";
        deleteButton.type = "button";
        deleteButton.textContent = "삭제";
        deleteButton.addEventListener("click", () => deleteResearchActivity(activity));
        actions.append(editButton, deleteButton);
        item.append(details, actions);
        researchActivityList.append(item);
    }
}

async function loadResearchActivities(filters = {}) {
    if (!access?.is_admin || !supabase) return;
    researchActivityForm.hidden = false;
    researchActivityForm.querySelectorAll("button").forEach(button => { button.disabled = false; });
    researchActivityListStatus.textContent = "연구소 활동을 불러오는 중입니다.";
    researchActivityList.replaceChildren();
    const activityField = filters.activityField?.trim() || "";
    const title = filters.title?.trim() || "";
    const content = filters.content?.trim() || "";
    const hasFilters = Boolean(activityField || title || content);
    let query = supabase
        .from("research_activities")
        .select("activity_id,activity_date,activity_field,title,content,attachment_path,display_order")
        .order("display_order", { ascending: true })
        .order("activity_date", { ascending: false });
    if (activityField) query = query.eq("activity_field", activityField);
    if (title) query = query.ilike("title", `%${title}%`);
    if (content) query = query.ilike("content", `%${content}%`);
    const { data, error } = await query;
    if (error) {
        researchActivityListStatus.textContent = `연구소 활동을 불러오지 못했습니다: ${error.message}`;
        return;
    }
    researchActivities = data || [];
    renderResearchActivities();
    researchActivityListStatus.textContent = hasFilters
        ? researchActivities.length
            ? `조건에 맞는 연구소 활동이 ${researchActivities.length}건 조회되었습니다.`
            : "조건에 맞는 연구소 활동이 없습니다."
        : researchActivities.length
            ? `연구소 활동이 ${researchActivities.length}건 조회되었습니다.`
            : "등록된 연구소 활동이 없습니다.";
}

function resetResearchActivityForm({ preserveField = false } = {}) {
    const preservedField = preserveField ? researchActivityField.value : "";
    editingResearchActivity = null;
    researchActivityForm.reset();
    if (preserveField && RESEARCH_ACTIVITY_FIELDS.has(preservedField)) {
        researchActivityField.value = preservedField;
    }
    researchActivityDate.value = getTodayDateValue();
    researchActivityAttachment.required = false;
    researchActivityRefreshButton.textContent = "활동 조회";
    researchActivitySaveButton.textContent = "활동 추가";
    researchActivityAttachmentButton.textContent = "파일 선택";
    researchActivityAttachmentName.textContent = "선택된 파일 없음";
    researchActivityFileStatus.textContent = "";
    researchActivityFileStatus.hidden = true;
    researchActivityStatus.textContent = "";
}

function isDefaultResearchActivityAttachment(path) {
    return typeof path === "string" && path.split(/[?#]/, 1)[0].endsWith(DEFAULT_RESEARCH_ACTIVITY_ATTACHMENT_URL);
}

function editResearchActivity(activity) {
    if (!access?.is_admin) return;
    editingResearchActivity = activity;
    researchActivityDate.value = activity.activity_date;
    researchActivityField.value = activity.activity_field;
    updateAdminPagePreview(activity.activity_field);
    researchActivityTitle.value = activity.title;
    researchActivityContent.value = activity.content;
    researchActivityAttachment.value = "";
    researchActivityAttachment.required = false;
    researchActivityRefreshButton.textContent = "초기화";
    researchActivitySaveButton.textContent = "수정 저장";
    const hasUploadedAttachment = activity.attachment_path && !isDefaultResearchActivityAttachment(activity.attachment_path);
    researchActivityAttachmentButton.textContent = hasUploadedAttachment ? "파일 변경" : "파일 선택";
    researchActivityAttachmentName.textContent = hasUploadedAttachment ? "" : "기본 PDF 사용";
    researchActivityFileStatus.textContent = hasUploadedAttachment
        ? "파일을 새로 선택하지 않으면 기존 파일을 유지합니다."
        : "";
    researchActivityFileStatus.hidden = !hasUploadedAttachment;
    researchActivityListStatus.textContent = "";
    researchActivityStatus.textContent = "수정할 연구소 활동을 불러왔습니다. 수정 후 저장해 주세요.";
    researchActivityForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

researchActivityField.addEventListener("change", () => {
    if (researchActivityField.value) updateAdminPagePreview(researchActivityField.value);
});

researchActivityAttachment.addEventListener("change", () => {
    const file = researchActivityAttachment.files[0];
    const hasUploadedAttachment = editingResearchActivity?.attachment_path && !isDefaultResearchActivityAttachment(editingResearchActivity.attachment_path);
    researchActivityFileStatus.textContent = "";
    researchActivityFileStatus.hidden = true;
    researchActivityAttachmentButton.textContent = file || hasUploadedAttachment ? "파일 변경" : "파일 선택";
    researchActivityAttachmentName.textContent = file?.name || (hasUploadedAttachment ? "" : "기본 PDF 사용");
});

async function uploadResearchActivityFile(file, folder, allowedTypes) {
    if (file.size > RESEARCH_ACTIVITY_MAX_FILE_SIZE) {
        throw new Error("파일은 20MB 이하로 선택해 주세요.");
    }
    const mime = getResearchActivityFileMime(file, allowedTypes);
    if (!mime) throw new Error("지원되는 파일 형식을 선택해 주세요.");
    const extension = [...RESEARCH_ACTIVITY_MIME_BY_EXTENSION.entries()].find(([, value]) => value === mime)?.[0] || "bin";
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("research-activity-assets").upload(path, file, {
        contentType: mime,
        upsert: false
    });
    if (error) throw error;
    return path;
}

researchActivityForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!access?.is_admin || !supabase) return;
    const attachmentFile = researchActivityAttachment.files[0] || null;
    const previousActivity = editingResearchActivity;
    const date = researchActivityDate.value;
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
    const validDate = parsedDate && Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
    if (!validDate) {
        researchActivityStatus.textContent = "일자를 YYYY-MM-DD 형식으로 입력해 주세요.";
        return;
    }
    if (!RESEARCH_ACTIVITY_FIELDS.has(researchActivityField.value)) {
        researchActivityStatus.textContent = "분야를 목록에서 선택해 주세요.";
        return;
    }
    if (!researchActivityTitle.value.trim() || !researchActivityContent.value.trim()) {
        researchActivityStatus.textContent = "제목과 내용을 입력해 주세요.";
        return;
    }
    if (attachmentFile && !getResearchActivityFileMime(attachmentFile, RESEARCH_ACTIVITY_FILE_TYPES)) {
        researchActivityStatus.textContent = "첨부 파일은 PDF, JPG, PNG, WebP 또는 GIF 파일이어야 합니다.";
        return;
    }

    researchActivitySaveButton.disabled = true;
    researchActivityStatus.textContent = previousActivity ? "연구소 활동을 수정하고 있습니다." : "연구소 활동을 등록하고 있습니다.";
    const uploadedPaths = [];
    try {
        const payload = {
            activity_date: date,
            activity_field: researchActivityField.value.trim(),
            title: researchActivityTitle.value.trim(),
            content: researchActivityContent.value.trim()
        };
        if (attachmentFile) {
            payload.attachment_path = await uploadResearchActivityFile(attachmentFile, "attachments", RESEARCH_ACTIVITY_FILE_TYPES);
            uploadedPaths.push(payload.attachment_path);
        } else if (previousActivity) {
            payload.attachment_path = previousActivity.attachment_path || `${window.location.origin}${DEFAULT_RESEARCH_ACTIVITY_ATTACHMENT_URL}`;
        } else {
            payload.attachment_path = `${window.location.origin}${DEFAULT_RESEARCH_ACTIVITY_ATTACHMENT_URL}`;
        }

        const result = previousActivity
            ? await supabase.from("research_activities")
                .update({ ...payload })
                .eq("activity_id", previousActivity.activity_id)
                .select("activity_id,activity_date,activity_field,title,content,attachment_path,display_order")
                .single()
            : await supabase.from("research_activities")
                .insert(payload)
                .select("activity_id,activity_date,activity_field,title,content,attachment_path,display_order")
                .single();
        if (result.error) throw result.error;

        const oldPaths = previousActivity && attachmentFile && previousActivity.attachment_path && !/^https?:\/\//i.test(previousActivity.attachment_path)
            ? [previousActivity.attachment_path]
            : [];
        let cleanupError = null;
        if (oldPaths.length) cleanupError = (await supabase.storage.from("research-activity-assets").remove(oldPaths)).error;
        const savedActivity = result.data;
        researchActivities = previousActivity
            ? researchActivities.map(activity => activity.activity_id === savedActivity.activity_id ? savedActivity : activity)
            : [savedActivity];
        renderResearchActivities();
        if (!previousActivity) researchActivityListStatus.textContent = "";
        editResearchActivity(savedActivity);
        updateAdminPagePreview(savedActivity.activity_field, true);
        researchActivityStatus.textContent = cleanupError
            ? "활동은 저장했지만 교체 전 파일을 삭제하지 못했습니다."
            : "연구소 활동을 수정했습니다. 계속 수정할 수 있습니다.";
    } catch (error) {
        if (uploadedPaths.length) await supabase.storage.from("research-activity-assets").remove(uploadedPaths);
        researchActivityStatus.textContent = `저장하지 못했습니다: ${error.message}`;
    } finally {
        researchActivitySaveButton.disabled = false;
    }
});

async function deleteResearchActivity(activity) {
    if (!access?.is_admin || !supabase) return;
    if (!window.confirm(`“${activity.title}” 활동을 삭제할까요? 이미지와 첨부 파일도 함께 삭제됩니다.`)) return;
    researchActivityListStatus.textContent = `“${activity.title}” 활동을 삭제하고 있습니다.`;
    const { error } = await supabase.from("research_activities").delete().eq("activity_id", activity.activity_id);
    if (error) {
        researchActivityListStatus.textContent = `삭제하지 못했습니다: ${error.message}`;
        return;
    }
    const assetPaths = [activity.attachment_path].filter(path => path && !/^https?:\/\//i.test(path));
    const cleanupError = assetPaths.length
        ? (await supabase.storage.from("research-activity-assets").remove(assetPaths)).error
        : null;
    await loadResearchActivities();
    researchActivityListStatus.textContent = cleanupError
        ? `활동은 삭제했지만 파일 삭제에 실패했습니다: ${cleanupError.message}`
        : `“${activity.title}” 활동을 삭제했습니다.`;
}

function getRememberedProfileId() {
    try { return sessionStorage.getItem("polalabMemberSelectedProfileId"); } catch { return null; }
}

function rememberProfileId(profileId) {
    try { sessionStorage.setItem("polalabMemberSelectedProfileId", profileId); } catch { /* optional */ }
}

async function callProfileApi(method, body) {
    const { data: { session } } = await supabase.auth.getSession();
    const response = await fetch("/api/member-profiles", {
        method,
        cache: "no-store",
        headers: {
            Authorization: `Bearer ${session?.access_token || ""}`,
            ...(body ? { "Content-Type": "application/json" } : {})
        },
        ...(body ? { body: JSON.stringify(body) } : {})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "요청을 처리하지 못했습니다.");
    return result;
}

function renderProfile(profile) {
    if (!profile) return;
    activeProfile = profile;
    saveButton.textContent = creatingProfile ? "구성원 추가" : "변경 내용 저장";
    profileForm.elements.email.value = profile.email || (profile.id === access?.member_id ? activeUser?.email || "" : "");
    profileForm.elements.email.required = creatingProfile || !access?.is_admin;
    profileForm.elements.name.value = profile.name;
    profileForm.elements.role.value = profile.role || "";
    profileForm.elements.career_items.value = (profile.career_items || []).join("\n");
    profileForm.elements.photo.value = "";
    photoPreview.src = profile.photo_url || DEFAULT_MEMBER_PHOTO;
    photoPreview.hidden = false;
    adminRoleInput.checked = profile.is_admin === true;
    adminRoleWrap.hidden = !access?.is_admin || creatingProfile;
    deleteButton.hidden = !access?.is_admin || creatingProfile || !adminApiAvailable;
    deleteButton.disabled = access?.member_id === profile.id || profile.is_admin === true;
    deleteButton.title = access?.member_id === profile.id
        ? "현재 로그인한 계정의 구성원은 삭제할 수 없습니다."
        : profile.is_admin ? "어드민 권한이 있는 구성원은 삭제할 수 없습니다." : "";
    message.textContent = "";
}

function renderProfiles(selectedId = activeProfile?.id || getRememberedProfileId()) {
    const editableProfiles = access.is_admin
        ? profiles
        : profiles.filter(profile => profile.id === access.member_id);

    addButton.hidden = !access.is_admin || !adminApiAvailable || creatingProfile;
    profileSelectorWrap.hidden = !access.is_admin || creatingProfile || editableProfiles.length === 0;
    const canReorderProfiles = access.is_admin && !creatingProfile && editableProfiles.length >= 2;
    const canManageProfiles = access.is_admin && !creatingProfile && adminApiAvailable;
    moveUpButton.hidden = !canReorderProfiles;
    moveDownButton.hidden = !canReorderProfiles;
    orderControls.hidden = !(canReorderProfiles || canManageProfiles);

    if (!editableProfiles.length) {
        profileManagement.hidden = !(access.is_admin && adminApiAvailable);
        profileForm.hidden = true;
        activeProfile = null;
        deleteButton.hidden = true;
        adminRoleWrap.hidden = true;
        setStatus(access.is_admin
            ? adminApiAvailable ? "등록된 구성원이 없습니다. 새 구성원을 추가해 주세요." : "프로필 관리 서버 설정이 필요합니다. 관리자에게 문의해 주세요."
            : "수정할 수 있는 프로필이 연결되어 있지 않습니다. 관리자에게 문의해 주세요.");
        return;
    }

    const selectedProfileId = rebuildProfileSelector(editableProfiles, selectedId);
    if (access.is_admin && selectedProfileId) rememberProfileId(selectedProfileId);
    const selectedProfile = editableProfiles.find(profile => profile.id === selectedProfileId);
    profileManagement.hidden = false;
    renderProfile(selectedProfile);
    profileForm.hidden = false;
    setStatus(access.is_admin
        ? adminApiAvailable
            ? "관리자 로그인됨 · 연구소 활동, 기부금 활용실적과 구성원 프로필을 관리할 수 있습니다."
            : `관리자 로그인됨 · 서버 API 확인 실패${adminApiError ? `: ${adminApiError}` : "."}`
        : "구성원 로그인됨 · 본인 프로필을 수정할 수 있습니다.");
}

function rebuildProfileSelector(editableProfiles, selectedId) {
    profileSelector.replaceChildren();
    for (const profile of editableProfiles) {
        const option = document.createElement("option");
        option.value = profile.id;
        option.textContent = profile.role ? `${profile.name} · ${profile.role}` : profile.name;
        profileSelector.append(option);
    }
    const selectedProfileId = editableProfiles.some(profile => profile.id === selectedId)
        ? selectedId
        : editableProfiles[0]?.id;
    profileSelector.value = selectedProfileId || "";
    const selectedIndex = editableProfiles.findIndex(profile => profile.id === selectedProfileId);
    moveUpButton.disabled = selectedIndex <= 0;
    moveDownButton.disabled = selectedIndex < 0 || selectedIndex >= editableProfiles.length - 1;
    renderProfileListWindow(editableProfiles, selectedIndex);
    return selectedProfileId;
}

function renderProfileListWindow(editableProfiles, selectedIndex) {
    profileListWindow.replaceChildren();
    const firstVisibleIndex = Math.max(0, Math.min(selectedIndex - 1, editableProfiles.length - 3));
    for (let row = 0; row < 3; row += 1) {
        const profileIndex = firstVisibleIndex + row;
        const profile = editableProfiles[profileIndex];
        const item = document.createElement("div");
        item.className = "member-profile-list-window__item";
        if (!profile) {
            item.classList.add("member-profile-list-window__item--empty");
            item.setAttribute("aria-hidden", "true");
        } else {
            item.setAttribute("role", "option");
            const selected = profileIndex === selectedIndex;
            item.setAttribute("aria-selected", String(selected));
            item.tabIndex = selected ? 0 : -1;
            item.dataset.profileId = profile.id;
            item.textContent = profile.role ? `${profile.name} · ${profile.role}` : profile.name;
        }
        profileListWindow.append(item);
    }
}

function selectProfile(profileId) {
    creatingProfile = false;
    saveButton.textContent = "변경 내용 저장";
    profileSelector.value = profileId;
    renderProfiles(profileId);
    profileListWindow.querySelector('[aria-selected="true"]')?.focus();
}

async function loadEditor() {
    if (!activeUser || !supabase) return;

    const { data: accessData, error: accessError } = await supabase
        .from("member_access")
        .select("member_id,is_admin")
        .eq("user_id", activeUser.id)
        .maybeSingle();
    if (accessError) {
        setStatus(`편집 권한을 확인하지 못했습니다: ${accessError.message}`);
        return;
    }
    access = accessData;
    if (!canEdit()) {
        profileForm.hidden = true;
        setStatus("로그인 계정에 프로필 편집 권한이 없습니다. 관리자에게 문의해 주세요.");
        return;
    }

    const { data, error } = await supabase
        .from("members")
        .select("id,name,role,photo_url,career_items,sort_order")
        .order("sort_order", { ascending: true });
    if (error) {
        setStatus(`프로필을 불러오지 못했습니다: ${error.message}`);
        return;
    }
    profiles = (data || []).map(profile => ({
        ...profile,
        email: access.is_admin ? "example@domain.com" : profile.id === access.member_id ? activeUser.email || "" : "",
        email_is_placeholder: access.is_admin,
        is_admin: false
    }));
    adminApiAvailable = false;
    adminApiError = "";
    if (access.is_admin) {
        const { data: roleRows, error: roleError } = await supabase
            .from("member_access")
            .select("member_id,is_admin")
            .not("member_id", "is", null);
        if (!roleError) {
            const rolesByMember = new Map((roleRows || []).map(row => [row.member_id, row.is_admin === true]));
            profiles = profiles.map(profile => ({ ...profile, is_admin: rolesByMember.get(profile.id) === true }));
        }
        try {
            const result = await callProfileApi("GET");
            profiles = result.profiles || [];
            adminApiAvailable = true;
        } catch (error) {
            adminApiError = error.message || "응답을 확인하지 못했습니다.";
        }
    }
    creatingProfile = false;
    renderProfiles();
    if (access.is_admin) {
        const firstAdminMenu = adminMenuButtons[0];
        await showAdminView(firstAdminMenu?.dataset.adminView || "profiles");
        requestAnimationFrame(() => firstAdminMenu?.focus());
    }
}

async function updateSession(session) {
    activeUser = session?.user ?? null;
    access = null;
    profileManagement.hidden = true;
    profileForm.hidden = true;
    adminMenu.hidden = true;
    adminProfileView.hidden = false;
    adminDonationView.hidden = true;
    adminResearchView.hidden = true;
    adminSmtpView.hidden = true;
    memberEditMain.classList.remove("member-edit-main--research");
    addButton.hidden = true;
    logoutButton.hidden = !activeUser;

    if (!supabase) {
        loginForm.hidden = true;
        setStatus("프로필 편집을 시작하려면 Supabase 설정이 필요합니다.");
        return;
    }
    if (activeUser) {
        loginForm.hidden = true;
        setStatus("편집 권한을 확인하고 있습니다.");
        await loadEditor();
    } else if (loginAllowed) {
        loginForm.hidden = false;
        setStatus("초대받은 이메일로 로그인 링크를 받아 주세요.");
    } else {
        loginForm.hidden = true;
        setStatus("보안을 위해 지정된 네트워크에서만 구성원 로그인을 시작할 수 있습니다.");
    }
}

for (const button of adminMenuButtons) {
    button.addEventListener("click", () => showAdminView(button.dataset.adminView));
}

researchActivityRefreshButton.addEventListener("click", () => {
    if (editingResearchActivity) {
        const activityField = researchActivityField.value;
        resetResearchActivityForm({ preserveField: true });
        loadResearchActivities({ activityField });
        return;
    }
    loadResearchActivities({
        activityField: researchActivityField.value,
        title: researchActivityTitle.value,
        content: researchActivityContent.value
    });
});

async function checkLoginAllowed() {
    try {
        const response = await fetch("/api/member-login-access", { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        loginAllowed = result.allowed === true;
    } catch {
        loginAllowed = false;
    }
}

function startNewProfile() {
    if (!access?.is_admin || !adminApiAvailable) return;
    creatingProfile = true;
    activeProfile = null;
    profileSelectorWrap.hidden = true;
    orderControls.hidden = true;
    profileForm.hidden = false;
    profileForm.reset();
    profileForm.elements.email.required = true;
    profileForm.elements.role.value = "";
    photoPreview.src = DEFAULT_MEMBER_PHOTO;
    photoPreview.hidden = false;
    adminRoleWrap.hidden = true;
    deleteButton.hidden = true;
    saveButton.textContent = "구성원 추가";
    message.textContent = "이름과 이메일은 필수입니다. 사진을 선택하지 않으면 기본 이미지가 사용됩니다.";
    setStatus("새 구성원 프로필을 입력해 주세요.");
}

async function moveSelectedProfile(direction) {
    if (!access?.is_admin || !activeProfile) return;
    const currentIndex = profiles.findIndex(profile => profile.id === activeProfile.id);
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= profiles.length) return;
    const reordered = [...profiles];
    [reordered[currentIndex], reordered[nextIndex]] = [reordered[nextIndex], reordered[currentIndex]];
    profiles = reordered;
    orderDirty = true;
    const editableProfiles = access.is_admin ? profiles : profiles.filter(profile => profile.id === access.member_id);
    rebuildProfileSelector(editableProfiles, activeProfile.id);
    message.textContent = "수정할 구성원 목록에 순서를 반영했습니다. 공개 페이지에는 변경 내용 저장 후 적용됩니다.";
}

async function setProfileSortOrder(profileId, sortOrder) {
    const { data, error } = await supabase.from("members")
        .update({ sort_order: sortOrder })
        .eq("id", profileId)
        .select("id")
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("프로필 순서를 저장할 권한이 없거나 프로필을 찾지 못했습니다.");
}

async function saveProfileOrderDirectly() {
    const { data: originalRows, error: loadError } = await supabase.from("members")
        .select("id,sort_order")
        .order("sort_order", { ascending: true });
    if (loadError) throw loadError;
    if (originalRows.length !== profiles.length) throw new Error("구성원 목록이 변경되어 순서를 저장할 수 없습니다. 목록을 새로고침해 주세요.");

    const maxOrder = Math.max(0, ...originalRows.map(profile => Number(profile.sort_order) || 0));
    const temporaryBase = maxOrder + originalRows.length + 20;
    try {
        for (const [index, profile] of originalRows.entries()) {
            await setProfileSortOrder(profile.id, temporaryBase + index);
        }
        for (const [index, profile] of profiles.entries()) {
            await setProfileSortOrder(profile.id, index + 1);
        }
    } catch (error) {
        try {
            const { data: currentRows } = await supabase.from("members").select("id,sort_order");
            const rollbackBase = Math.max(0, ...(currentRows || []).map(profile => Number(profile.sort_order) || 0))
                + originalRows.length + 20;
            for (const [index, profile] of (currentRows || []).entries()) {
                await setProfileSortOrder(profile.id, rollbackBase + index);
            }
            for (const profile of originalRows) await setProfileSortOrder(profile.id, profile.sort_order);
        } catch {
            throw new Error(`${error.message} 순서 복구도 완료하지 못했습니다. 관리자 확인이 필요합니다.`);
        }
        throw error;
    }
}

async function persistProfileOrder() {
    if (!orderDirty) return;
    const { error } = await supabase.rpc("admin_reorder_members", {
        p_member_ids: profiles.map(profile => profile.id)
    });
    if (error) {
        const missingFunction = error.code === "PGRST202"
            || /admin_reorder_members.*(not found|does not exist)|function .*admin_reorder_members/i.test(error.message || "");
        if (!missingFunction) throw error;
        await saveProfileOrderDirectly();
    }
    profiles = profiles.map((profile, index) => ({ ...profile, sort_order: index + 1 }));
    orderDirty = false;
    try {
        localStorage.setItem("polalabMemberDirectoryOrderUpdatedAt", String(Date.now()));
    } catch {
        // The public directory still loads the saved database order on navigation.
    }
}

async function uploadPhoto(profileId, photo) {
    if (!photo) return DEFAULT_MEMBER_PHOTO;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(photo.type) || photo.size > 5 * 1024 * 1024) {
        throw new Error("JPG, PNG 또는 WebP 사진을 5MB 이하로 선택해 주세요.");
    }
    const extension = photo.type === "image/jpeg" ? "jpg" : photo.type.split("/")[1];
    const path = `${profileId}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("member-photos").upload(path, photo, {
        contentType: photo.type,
        upsert: false
    });
    if (error) throw error;
    return supabase.storage.from("member-photos").getPublicUrl(path).data.publicUrl;
}

profileSelector.addEventListener("change", () => {
    selectProfile(profileSelector.value);
});

profileListWindow.addEventListener("click", event => {
    const item = event.target.closest("[data-profile-id]");
    if (item) selectProfile(item.dataset.profileId);
});

profileListWindow.addEventListener("keydown", event => {
    const editableProfiles = access?.is_admin
        ? profiles
        : profiles.filter(profile => profile.id === access?.member_id);
    const selectedIndex = editableProfiles.findIndex(profile => profile.id === profileSelector.value);
    let nextIndex = selectedIndex;
    if (event.key === "ArrowUp") nextIndex -= 1;
    else if (event.key === "ArrowDown") nextIndex += 1;
    else if (event.key === "PageUp") nextIndex -= 3;
    else if (event.key === "PageDown") nextIndex += 3;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = editableProfiles.length - 1;
    else return;

    event.preventDefault();
    const boundedIndex = Math.max(0, Math.min(editableProfiles.length - 1, nextIndex));
    const nextProfile = editableProfiles[boundedIndex];
    if (nextProfile) selectProfile(nextProfile.id);
});

addButton.addEventListener("click", startNewProfile);
moveUpButton.addEventListener("click", () => moveSelectedProfile(-1));
moveDownButton.addEventListener("click", () => moveSelectedProfile(1));

deleteButton.addEventListener("click", async () => {
    if (!access?.is_admin || !activeProfile || !adminApiAvailable) return;
    if (!window.confirm(`${activeProfile.name} 구성원을 목록에서 삭제할까요? 프로필과 로그인 계정 연결만 해제되며 로그인 계정 자체는 삭제되지 않습니다. 어드민 권한이 있는 구성원과 현재 로그인한 계정은 삭제할 수 없습니다.`)) return;
    deleteButton.disabled = true;
    message.textContent = "구성원을 삭제하고 있습니다.";
    const deletedId = activeProfile.id;
    try {
        await callProfileApi("DELETE", { id: deletedId });
        profiles = profiles.filter(profile => profile.id !== deletedId);
        activeProfile = null;
        renderProfiles();
        message.textContent = "구성원을 삭제했습니다.";
    } catch (error) {
        message.textContent = `삭제하지 못했습니다: ${error.message}`;
    } finally {
        deleteButton.disabled = false;
    }
});

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase || !loginAllowed) return;
    const button = loginForm.querySelector("button[type=submit]");
    button.disabled = true;
    setStatus("로그인 링크를 보내고 있습니다.");
    loginNotice.classList.remove("member-edit-login__notice--success");
    loginNotice.textContent = "로그인 링크를 보내고 있습니다.";
    try {
        const { error } = await supabase.auth.signInWithOtp({
            email: loginForm.elements.email.value.trim(),
            options: { shouldCreateUser: false, emailRedirectTo: `${PRODUCTION_SITE_ORIGIN}/member-edit.html` }
        });
        if (error) throw error;
        const notice = "메일함을 확인해 주세요. 로그인 링크를 보냈습니다. 스팸함도 확인해 보세요.";
        setStatus(notice);
        loginNotice.textContent = notice;
        loginNotice.classList.add("member-edit-login__notice--success");
    } catch (error) {
        const rateLimited = error.status === 429
            || error.code === "over_email_send_rate_limit"
            || /email rate limit exceeded/i.test(error.message || "");
        setStatus(rateLimited
            ? "이메일 발송 한도에 도달했습니다. 잠시 후 다시 시도하거나 사용자 지정 SMTP를 설정해 주세요."
            : `로그인 링크를 보내지 못했습니다: ${error.message || "네트워크를 확인해 주세요."}`);
        loginNotice.textContent = "로그인 링크 요청을 완료하지 못했습니다. 위 안내를 확인해 주세요.";
    } finally {
        button.disabled = false;
    }
});

logoutButton.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setStatus(`로그아웃하지 못했습니다: ${error.message}`);
});

smtpAuthTestForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!access?.is_admin || !supabase) return;
    const button = smtpAuthTestForm.querySelector("button[type=submit]");
    let password = smtpAuthTestPassword.value;
    smtpAuthTestPassword.value = "";
    button.disabled = true;
    smtpAuthTestStatus.textContent = "SMTP 인증을 확인하고 있습니다.";
    smtpAuthTestStatus.dataset.state = "sending";
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("관리자 로그인 세션이 필요합니다.");
        const response = await fetch("/api/smtp-auth-test", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.access_token}`
            },
            body: JSON.stringify({ password })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "SMTP 인증을 확인하지 못했습니다.");
        smtpAuthTestStatus.textContent = result.message;
        smtpAuthTestStatus.dataset.state = result.authenticated ? "success" : "error";
    } catch (error) {
        smtpAuthTestStatus.textContent = error.message || "SMTP 인증을 확인하지 못했습니다.";
        smtpAuthTestStatus.dataset.state = "error";
    } finally {
        password = "";
        button.disabled = false;
    }
});

profileForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase || !canEdit()) return;

    const submit = profileForm.querySelector("button[type=submit]");
    submit.disabled = true;
    message.textContent = creatingProfile ? "구성원 프로필을 추가하고 있습니다." : "저장 중입니다.";
    const photo = profileForm.elements.photo.files[0];
    let uploadedObjectPath = null;
    let rowSaved = false;

    try {
        const email = profileForm.elements.email.value.trim().toLowerCase();
        const name = profileForm.elements.name.value.trim();
        const role = profileForm.elements.role.value.trim();
        const careerItems = profileForm.elements.career_items.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);

        if (!creatingProfile && access.is_admin && activeProfile) {
            const emailChanged = email && email.toLowerCase() !== (activeProfile.email || "").toLowerCase();
            const adminRoleChanged = adminRoleInput.checked !== (activeProfile.is_admin === true);
            if ((emailChanged || adminRoleChanged) && !adminApiAvailable) {
                throw new Error("로그인 계정이나 어드민 권한을 변경할 수 없습니다. Cloudflare Pages의 SUPABASE_URL과 SUPABASE_SECRET_KEY 설정 및 최신 Preview 배포를 확인한 뒤 다시 시도해 주세요.");
            }
        }

        if (creatingProfile) {
            if (!access.is_admin || !adminApiAvailable) throw new Error("관리자 서버 설정이 필요합니다.");
            const { profile, linked } = await callProfileApi("POST", { email, name, role, career_items: careerItems });
            activeProfile = profile;
            rowSaved = true;
            let photoUrl = DEFAULT_MEMBER_PHOTO;
            if (photo) {
                photoUrl = await uploadPhoto(profile.id, photo);
                uploadedObjectPath = photoUrl.split("/member-photos/").pop();
                const { error } = await supabase.from("members").update({ photo_url: photoUrl }).eq("id", profile.id);
                if (error) throw error;
            }
            profiles.push({ ...profile, photo_url: photoUrl });
            creatingProfile = false;
            if (orderDirty) await persistProfileOrder();
            renderProfiles(profile.id);
            message.textContent = linked
                ? `구성원을 추가하고 기존 ${email} 로그인 계정에 연결했습니다. 초대 메일은 보내지 않았습니다.`
                : "구성원 프로필을 추가했습니다. 초대 메일은 보내지 않았습니다.";
            return;
        }

        if (!activeProfile) throw new Error("수정할 프로필을 선택해 주세요.");
        const currentProfile = activeProfile;
        const emailChanged = email && email.toLowerCase() !== (currentProfile.email || "").toLowerCase();
        let nextIsAdmin = access.is_admin ? adminRoleInput.checked : currentProfile.is_admin === true;
        if (access.is_admin && nextIsAdmin && !currentProfile.is_admin
            && currentProfile.email_is_placeholder && !emailChanged) {
            throw new Error("어드민 계정을 연결하려면 실제 로그인 이메일 주소를 입력해 주세요.");
        }
        if (access.is_admin) {
            if (!adminApiAvailable) throw new Error("이메일 중복을 확인할 수 없습니다. 서버 설정 및 최신 Preview 배포를 확인해 주세요.");
            await callProfileApi("PATCH", {
                id: currentProfile.id,
                email,
                is_admin: nextIsAdmin,
                validate_only: true
            });
        }

        let photoUrl = currentProfile.photo_url || DEFAULT_MEMBER_PHOTO;
        if (photo) {
            photoUrl = await uploadPhoto(currentProfile.id, photo);
            uploadedObjectPath = photoUrl.split("/member-photos/").pop();
        }

        const payload = { name, role, photo_url: photoUrl, career_items: careerItems };
        const { data, error } = await supabase.from("members")
            .update(payload)
            .eq("id", currentProfile.id)
            .select("id,name,role,photo_url,career_items,sort_order")
            .single();
        if (error) throw error;
        rowSaved = true;
        if (orderDirty) await persistProfileOrder();

        let accountNotice = "";
        if (access.is_admin && (emailChanged || nextIsAdmin !== (currentProfile.is_admin === true))) {
            const result = await callProfileApi("PATCH", {
                id: currentProfile.id,
                email: emailChanged ? email : "",
                is_admin: nextIsAdmin
            });
            nextIsAdmin = result.is_admin;
            accountNotice = result.linked === true
                ? " 기존 로그인 계정을 초대 없이 연결했습니다."
                : result.linked === false && emailChanged
                    ? " 이메일 정보를 저장했습니다. 초대 메일은 보내지 않았습니다."
                    : emailChanged ? " 로그인 이메일을 변경했습니다." : " 어드민 권한을 변경했습니다.";
        } else if (!access.is_admin && emailChanged) {
            const { error: emailError } = await supabase.auth.updateUser(
                { email },
                { emailRedirectTo: `${PRODUCTION_SITE_ORIGIN}/member-edit.html` }
            );
            if (emailError) throw new Error(`프로필은 저장했지만 이메일 변경 요청에 실패했습니다: ${emailError.message}`);
            accountNotice = " 새 이메일 주소로 확인 메일을 보냈습니다. 메일 확인 후 변경이 완료됩니다.";
        }

        const updatedProfile = {
            ...data,
            sort_order: profiles.find(profile => profile.id === data.id)?.sort_order ?? data.sort_order,
            email: emailChanged ? email : currentProfile.email,
            email_is_placeholder: emailChanged ? false : currentProfile.email_is_placeholder,
            is_admin: nextIsAdmin
        };
        profiles = profiles.map(profile => profile.id === data.id ? updatedProfile : profile);
        renderProfiles(data.id);
        message.textContent = `저장했습니다.${accountNotice}`;
    } catch (error) {
        if (uploadedObjectPath && !rowSaved) {
            await supabase.storage.from("member-photos").remove([uploadedObjectPath]);
        }
        message.textContent = rowSaved
            ? `프로필은 저장했지만 후속 작업에 실패했습니다: ${error.message}`
            : `저장하지 못했습니다: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});

await checkLoginAllowed();
if (supabase) {
    const { data: { session } } = await supabase.auth.getSession();
    await updateSession(session);
    supabase.auth.onAuthStateChange((_event, nextSession) => {
        const currentUserId = activeUser?.id || null;
        const nextUserId = nextSession?.user?.id || null;
        if (currentUserId === nextUserId) {
            activeUser = nextSession?.user ?? null;
            return;
        }
        queueMicrotask(() => updateSession(nextSession));
    });
} else {
    updateSession(null);
}
