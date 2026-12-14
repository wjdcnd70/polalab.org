const 탭목록 = [...document.querySelectorAll('.donation-tabs [role="tab"]')];

function 탭선택(선택탭, 초점이동 = false) {
    for (const 탭 of 탭목록) {
        const 선택됨 = 탭 === 선택탭;
        const 패널목록 = 탭.getAttribute("aria-controls").split(/\s+/)
            .map(패널아이디 => document.getElementById(패널아이디))
            .filter(Boolean);
        탭.setAttribute("aria-selected", String(선택됨));
        탭.tabIndex = 선택됨 ? 0 : -1;
        탭.classList.toggle("is-active", 선택됨);
        for (const 패널 of 패널목록) 패널.hidden = !선택됨;
    }
    document.getElementById("contents")?.classList.toggle("is-collaboration-selected", 선택탭.id === "donation-tab-collaboration");
    if (초점이동) 선택탭.focus();
}

function 탭링크선택(이벤트) {
    const 링크 = 이벤트.target.closest("a[href*='#donation-tab-']");
    if (!링크) return;
    const 주소 = new URL(링크.href, location.href);
    if (주소.origin !== location.origin || 주소.pathname !== location.pathname) return;
    const 탭 = 탭목록.find(항목 => 항목.id === 주소.hash.slice(1));
    if (!탭) return;
    이벤트.preventDefault();
    탭선택(탭);
    history.replaceState(null, "", `${location.pathname}${location.search}${주소.hash}`);
}

document.addEventListener("click", 탭링크선택);

for (const [순서, 탭] of 탭목록.entries()) {
    탭.addEventListener("click", () => 탭선택(탭));
    탭.addEventListener("keydown", 이벤트 => {
        let 다음순서 = 순서;
        if (이벤트.key === "ArrowRight") 다음순서 = (순서 + 1) % 탭목록.length;
        else if (이벤트.key === "ArrowLeft") 다음순서 = (순서 - 1 + 탭목록.length) % 탭목록.length;
        else if (이벤트.key === "Home") 다음순서 = 0;
        else if (이벤트.key === "End") 다음순서 = 탭목록.length - 1;
        else return;
        이벤트.preventDefault();
        탭선택(탭목록[다음순서], true);
    });
}

const 해시패널아이디 = window.location.hash.slice(1);
const 해시탭 = 탭목록.find(탭 =>
    탭.id === 해시패널아이디 ||
    탭.getAttribute("aria-controls").split(/\s+/).includes(해시패널아이디)
);
if (해시탭) 탭선택(해시탭);
