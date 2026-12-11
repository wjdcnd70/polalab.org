const 탭목록 = [...document.querySelectorAll('.donation-tabs [role="tab"]')];

function 탭선택(선택탭, 초점이동 = false) {
    for (const 탭 of 탭목록) {
        const 선택됨 = 탭 === 선택탭;
        const 패널 = document.getElementById(탭.getAttribute("aria-controls"));
        탭.setAttribute("aria-selected", String(선택됨));
        탭.tabIndex = 선택됨 ? 0 : -1;
        탭.classList.toggle("is-active", 선택됨);
        if (패널) 패널.hidden = !선택됨;
    }
    if (초점이동) 선택탭.focus();
}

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

const 해시탭 = 탭목록.find(탭 =>
    탭.id === window.location.hash.slice(1) ||
    탭.getAttribute("aria-controls") === window.location.hash.slice(1)
);
if (해시탭) 탭선택(해시탭);
