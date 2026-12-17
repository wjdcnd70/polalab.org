let 최신복사요청 = 0;

for (const 복사버튼 of document.querySelectorAll("[data-copy-target], [data-copy-value]")) {
    복사버튼.addEventListener("click", async () => {
        const 요청번호 = ++최신복사요청;
        for (const 이전상태 of document.querySelectorAll(".donation-account-copy-status")) 이전상태.textContent = "";
        const 원본 = 복사버튼.dataset.copyTarget ? document.getElementById(복사버튼.dataset.copyTarget) : null;
        const 상태 = document.getElementById(복사버튼.dataset.copyStatus);
        let 복사할내용 = 복사버튼.dataset.copyValue ?? 원본?.textContent.trim();
        if (!복사할내용 || !상태) return;
        if (복사버튼.dataset.copyFormat === "account") 복사할내용 = 복사할내용.replace(/-/g, "");

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(복사할내용);
            } else {
                const 임시입력 = document.createElement("textarea");
                임시입력.value = 복사할내용;
                임시입력.style.position = "fixed";
                임시입력.style.opacity = "0";
                document.body.append(임시입력);
                임시입력.select();
                const 복사성공 = document.execCommand("copy");
                임시입력.remove();
                if (!복사성공) throw new Error("copy failed");
            }
            if (요청번호 === 최신복사요청) 상태.textContent = "복사됨";
        } catch {
            if (요청번호 === 최신복사요청) 상태.textContent = "복사할 수 없습니다";
        }
    });
}
