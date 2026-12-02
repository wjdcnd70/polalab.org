import { supabase } from "./supabase-client.js";

const status = document.querySelector("#donation-reports-status");
const list = document.querySelector("#donation-reports-list");
const previewFrame = document.querySelector("#donation-report-preview-frame");
const previewEmpty = document.querySelector("#donation-report-preview-empty");
const previewTools = document.querySelector("#donation-report-preview-tools");
const previewOpenLink = document.querySelector("#donation-report-preview-open");
const previewDownloadLink = document.querySelector("#donation-report-preview-download");

let selectedUrl = "";
let selectedReport = null;

function renderPreview() {
    if (!selectedUrl || !selectedReport) return;
    previewFrame.src = `${selectedUrl}#toolbar=1&navpanes=0`;
    previewOpenLink.href = selectedUrl;
    const filename = `${selectedReport.report_year}년 기부금 활용실적.pdf`;
    const downloadUrl = new URL(selectedUrl);
    downloadUrl.searchParams.set("download", filename);
    previewDownloadLink.href = downloadUrl.toString();
    previewDownloadLink.download = filename;
    previewTools.hidden = false;
    previewFrame.hidden = false;
    previewEmpty.hidden = true;
}

function selectReport(report, url, selectedLink) {
    for (const link of list.querySelectorAll("a")) link.removeAttribute("aria-current");
    selectedLink.setAttribute("aria-current", "true");
    selectedUrl = url;
    selectedReport = report;
    renderPreview();
}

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
