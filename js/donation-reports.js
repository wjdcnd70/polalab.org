import { supabase } from "./supabase-client.js";

const status = document.querySelector("#donation-reports-status");
const list = document.querySelector("#donation-reports-list");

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
        status.textContent = "해당 연도를 선택하면 기부금 활용실적 명세서를 확인할 수 있습니다.";
        for (const report of data) {
            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = /^https?:\/\//i.test(report.statement_pdf_path)
                ? report.statement_pdf_path
                : supabase.storage.from("donation-usage-reports").getPublicUrl(report.statement_pdf_path).data.publicUrl;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = `${report.report_year}년 기부금 활용실적 명세서 (PDF)`;
            item.append(link);
            list.append(item);
        }
    }
}
