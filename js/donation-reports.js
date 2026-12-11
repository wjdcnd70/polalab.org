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
        안내문.append(
            "공익법인법에 따라, 사단법인 정책법령연구소의 해당 연도",
            document.createElement("br"),
            "연간 기부금 모금액 및 활용실적 명세서를 공개합니다."
        );
        상태표시.append(안내문);

        const 페이지크기 = 10;
        const 페이지수 = Math.ceil(data.length / 페이지크기);
        const 페이지도구 = Array.from(document.querySelectorAll(".donation-reports-pagination"));
        const 항목목록 = data.map((실적) => {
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
            const 보기버튼 = document.createElement("a");
            보기버튼.className = "donation-reports__view";
            보기버튼.href = 주소;
            보기버튼.target = "_blank";
            보기버튼.rel = "noopener noreferrer";
            보기버튼.textContent = "활용실적 보기";
            항목.append(보기버튼);
            return 항목;
        });

        let 현재페이지 = 1;
        function 페이지표시하기(페이지) {
            현재페이지 = 페이지;
            const 시작 = (페이지 - 1) * 페이지크기;
            실적목록.replaceChildren(...항목목록.slice(시작, 시작 + 페이지크기));

            for (const 도구 of 페이지도구) {
                const 이전 = 도구.querySelector('[data-report-page="previous"]');
                const 다음 = 도구.querySelector('[data-report-page="next"]');
                이전.disabled = 페이지 === 1;
                다음.disabled = 페이지 === 페이지수;
                const 페이지버튼목록 = 도구.querySelector(".donation-reports-pagination__pages");
                페이지버튼목록.replaceChildren();
                const 첫번호 = Math.max(1, Math.min(페이지 - 1, 페이지수 - 2));
                for (let 번호 = 첫번호; 번호 <= Math.min(페이지수, 첫번호 + 2); 번호 += 1) {
                    const 버튼 = document.createElement("button");
                    버튼.type = "button";
                    버튼.textContent = String(번호);
                    버튼.setAttribute("aria-label", `${번호} 페이지`);
                    if (번호 === 페이지) 버튼.setAttribute("aria-current", "page");
                    버튼.addEventListener("click", () => 페이지표시하기(번호));
                    페이지버튼목록.append(버튼);
                }
            }
        }

        for (const 도구 of 페이지도구) {
            도구.hidden = 페이지수 <= 1;
            도구.querySelector('[data-report-page="previous"]').addEventListener("click", () => 페이지표시하기(현재페이지 - 1));
            도구.querySelector('[data-report-page="next"]').addEventListener("click", () => 페이지표시하기(현재페이지 + 1));
        }
        페이지표시하기(1);
    }
}
