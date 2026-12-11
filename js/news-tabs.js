const tabs = Array.from(document.querySelectorAll(".news-field-nav [role='tab']"));
const panels = Array.from(document.querySelectorAll(".news-tab-panel[role='tabpanel']"));
const fieldByTab = new Map([
    ["#field-press", { field: "언론보도", label: "언론보도" }],
    ["#field-oksam", { field: "옥샘서재", label: "옥샘서재" }]
]);

function selectNewsTab(tab, updateAddress = true) {
    const panelId = tab.getAttribute("aria-controls");
    const field = fieldByTab.get(tab.hash);
    if (!field) return;

    for (const item of tabs) {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
        item.classList.toggle("checked", selected);
        if (selected) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    }
    for (const panel of panels) panel.hidden = panel.id !== panelId;

    document.body.dataset.activityField = field.field;
    document.body.dataset.activityLabel = field.label;
    if (updateAddress) history.replaceState(null, "", `${location.pathname}${location.search}${tab.hash}`);
}

for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", event => {
        event.preventDefault();
        selectNewsTab(tab);
    });
    tab.addEventListener("keydown", event => {
        let nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        else return;
        event.preventDefault();
        selectNewsTab(tabs[nextIndex]);
        tabs[nextIndex].focus();
    });
}

document.addEventListener("click", event => {
    if (event.target.closest("[role='tab']")) return;
    const link = event.target.closest("a[href*='#field-']");
    if (!link) return;
    const address = new URL(link.href, location.href);
    if (address.origin !== location.origin || address.pathname !== location.pathname) return;
    const tab = tabs.find(item => item.hash === address.hash);
    if (!tab) return;
    event.preventDefault();
    selectNewsTab(tab);
});

const initialTab = tabs.find(tab => tab.hash === location.hash) || tabs[0];
if (initialTab) selectNewsTab(initialTab, false);
