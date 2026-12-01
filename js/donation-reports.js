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
        status.textContent = "공익법인법에 따라, 사단법인 정책법령연구소의 해당 연도 연간 기부금 모금액 및 활용실적 명세서를 공개합니다.";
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
