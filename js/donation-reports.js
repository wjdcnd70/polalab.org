import { supabase } from "./supabase-client.js";

const 상태표시 = document.querySelector("#donation-reports-status");
const 실적목록 = document.querySelector("#donation-reports-list");

if (!supabase) {
    상태표시.textContent = "기부금 활용실적을 불러오지 못했습니다.";
} else {
    const { data, error } = await supabase
        .from("donation_usage_reports")
        .select("report_year,statement_pdf_path")
        .order("report_year", { ascending: false });

    if (error) {
        상태표시.textContent = "기부금 활용실적을 불러오지 못했습니다.";
    } else if (!data?.length) {
        상태표시.textContent = "공개된 기부금 활용실적 명세서가 없습니다.";
    } else {
        상태표시.replaceChildren();
        const 안내문 = document.createElement("strong");
        안내문.textContent = "공익법인법에 따라, 사단법인 정책법령연구소의 해당 연도 연간 기부금 모금액 및 활용실적 명세서를 공개합니다.";
        상태표시.append(안내문);

        for (const 실적 of data) {
            const 항목 = document.createElement("li");
            const 링크 = document.createElement("a");
            const 주소 = /^https?:\/\//i.test(실적.statement_pdf_path)
                ? 실적.statement_pdf_path
                : supabase.storage.from("donation-usage-reports").getPublicUrl(실적.statement_pdf_path).data.publicUrl;
            링크.href = 주소;
            링크.target = "_blank";
            링크.rel = "noopener noreferrer";
            링크.textContent = `${실적.report_year}년 기부금 활용실적`;
            항목.append(링크);
            실적목록.append(항목);
        }
    }
}
