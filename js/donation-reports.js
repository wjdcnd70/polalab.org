import { supabase } from "./supabase-client.js";

const status = document.querySelector("#donation-reports-status");
const list = document.querySelector("#donation-reports-list");
const previewFrame = document.querySelector("#donation-report-preview-frame");
const previewEmpty = document.querySelector("#donation-report-preview-empty");
const zoomOutButton = document.querySelector("#donation-report-zoom-out");
const zoomInButton = document.querySelector("#donation-report-zoom-in");

let selectedUrl = "";
let zoomPercent = 100;

function renderPreview() {
    if (!selectedUrl) return;
    previewFrame.src = `${selectedUrl}#toolbar=1&navpanes=0&zoom=${zoomPercent}`;
    previewFrame.hidden = false;
    previewEmpty.hidden = true;
    zoomOutButton.disabled = zoomPercent <= 50;
    zoomInButton.disabled = zoomPercent >= 250;
}

function selectReport(report, url, selectedLink) {
    for (const link of list.querySelectorAll("a")) link.removeAttribute("aria-current");
    selectedLink.setAttribute("aria-current", "true");
    selectedUrl = url;
    zoomPercent = 100;
    renderPreview();
}

zoomOutButton.addEventListener("click", () => {
    if (!selectedUrl || zoomPercent <= 50) return;
    zoomPercent = Math.max(50, zoomPercent - 25);
    renderPreview();
});
zoomInButton.addEventListener("click", () => {
    if (!selectedUrl || zoomPercent >= 250) return;
    zoomPercent = Math.min(250, zoomPercent + 25);
    renderPreview();
});

if (!supabase) {
    status.textContent = "기부금 활용실적을 불러오지 못했습니다.";
} else {
    const { data, error } = await supabase
        .from("donation_usage_reports")
        .select("report_year,statement_pdf_path")
        .order("report_year", { ascending: false });

    if (error) {
        status.textContent = "기부금 활용실적을 불러오지 못했습니다.";
    } else if (!data?.length) {
        status.textContent = "공개된 기부금 활용실적 명세서가 없습니다.";
    } else {
        status.replaceChildren();
        const legalNotice = document.createElement("strong");
        legalNotice.textContent = "공익법인법에 따라, 사단법인 정책법령연구소의 해당 연도 연간 기부금 모금액 및 활용실적 명세서를 공개합니다.";
        status.append(legalNotice);
        for (const report of data) {
            const item = document.createElement("li");
            const link = document.createElement("a");
            const url = /^https?:\/\//i.test(report.statement_pdf_path)
                ? report.statement_pdf_path
                : supabase.storage.from("donation-usage-reports").getPublicUrl(report.statement_pdf_path).data.publicUrl;
            link.href = url;
            link.textContent = `${report.report_year}년 기부금 활용실적`;
            link.addEventListener("click", event => {
                event.preventDefault();
                selectReport(report, url, link);
            });
            item.append(link);
            list.append(item);
        }
        const firstLink = list.querySelector("a");
        if (firstLink) firstLink.click();
    }
}
