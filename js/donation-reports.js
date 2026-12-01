import { supabase } from "./supabase-client.js";

const status = document.querySelector("#donation-reports-status");
const list = document.querySelector("#donation-reports-list");
const previewFrame = document.querySelector("#donation-report-preview-frame");
const previewEmpty = document.querySelector("#donation-report-preview-empty");
const downloadLink = document.querySelector("#donation-report-download");
const previousPageButton = document.querySelector("#donation-report-previous");
const nextPageButton = document.querySelector("#donation-report-next");
const zoomOutButton = document.querySelector("#donation-report-zoom-out");
const zoomFitButton = document.querySelector("#donation-report-zoom-fit");
const zoomInButton = document.querySelector("#donation-report-zoom-in");
const pageLabel = document.querySelector("#donation-report-page");

let selectedUrl = "";
let currentPage = 1;
let zoomPercent = 100;

function renderPreview() {
    if (!selectedUrl) return;
    previewFrame.src = `${selectedUrl}#toolbar=1&navpanes=0&page=${currentPage}&zoom=${zoomPercent}`;
    previewFrame.hidden = false;
    previewEmpty.hidden = true;
    pageLabel.textContent = `페이지 ${currentPage} · ${zoomPercent}%`;
    previousPageButton.disabled = currentPage <= 1;
    nextPageButton.disabled = false;
    zoomOutButton.disabled = zoomPercent <= 50;
    zoomInButton.disabled = zoomPercent >= 250;
    zoomFitButton.disabled = zoomPercent === 100;
}

function selectReport(report, url, selectedLink) {
    for (const link of list.querySelectorAll("a")) link.removeAttribute("aria-current");
    selectedLink.setAttribute("aria-current", "true");
    selectedUrl = url;
    currentPage = 1;
    zoomPercent = 100;
    const downloadUrl = new URL(url);
    downloadUrl.searchParams.set("download", `${report.report_year}-donation-usage-report.pdf`);
    downloadLink.href = downloadUrl.toString();
    downloadLink.download = `${report.report_year}-donation-usage-report.pdf`;
    downloadLink.setAttribute("aria-disabled", "false");
    renderPreview();
}

previousPageButton.addEventListener("click", () => {
    if (currentPage <= 1) return;
    currentPage -= 1;
    renderPreview();
});
nextPageButton.addEventListener("click", () => {
    if (!selectedUrl) return;
    currentPage += 1;
    renderPreview();
});
zoomOutButton.addEventListener("click", () => {
    if (!selectedUrl || zoomPercent <= 50) return;
    zoomPercent = Math.max(50, zoomPercent - 25);
    renderPreview();
});
zoomFitButton.addEventListener("click", () => {
    if (!selectedUrl) return;
    zoomPercent = 100;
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
        status.textContent = "공익법인법에 따라, 사단법인 정책법령연구소의 해당 연도 연간 기부금 모금액 및 활용실적 명세서를 공개합니다.";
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
