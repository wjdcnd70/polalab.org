const 제안서양식 = document.querySelector("#collaboration-proposal-form");
const 상태안내 = document.querySelector("#collaboration-proposal-status");

제안서양식?.addEventListener("submit", async 이벤트 => {
    이벤트.preventDefault();
    if (!제안서양식.reportValidity()) return;

    const 전송버튼 = 제안서양식.querySelector("button[type='submit']");
    const 입력값 = Object.fromEntries(new FormData(제안서양식).entries());
    전송버튼.disabled = true;
    상태안내.textContent = "제안서를 보내고 있습니다.";
    상태안내.dataset.state = "sending";

    try {
        const 응답 = await fetch("/api/collaboration-proposals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(입력값)
        });
        const 결과 = await 응답.json().catch(() => ({}));
        if (!응답.ok) throw new Error(결과.error || "제안서를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
        제안서양식.reset();
        상태안내.textContent = "공동연구 제안서를 보냈습니다. 검토 후 회신드리겠습니다.";
        상태안내.dataset.state = "success";
    } catch (오류) {
        상태안내.textContent = 오류.message || "제안서를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.";
        상태안내.dataset.state = "error";
    } finally {
        전송버튼.disabled = false;
    }
});
