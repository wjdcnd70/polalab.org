import { supabase } from "./supabase-client.js";

const DEFAULT_MEMBER_PHOTO = "/images/default-member.svg";
const ORDER_CHANGE_SIGNAL_KEY = "polalabMemberDirectoryOrderUpdatedAt";
const profiles = new Map();
let displayedMemberIds = [];
let savedBodyOverflow = null;
let savedRootOverflow = null;
let savedPageScrollX = 0;
let savedPageScrollY = 0;

function syncPopupPageLock() {
    const hasOpenPopup = [...document.querySelectorAll(".member_popup")]
        .some(popup => getComputedStyle(popup).display !== "none");
    if (hasOpenPopup && savedBodyOverflow === null) {
        savedBodyOverflow = document.body.style.overflow;
        savedRootOverflow = document.documentElement.style.overflow;
        savedPageScrollX = window.scrollX;
        savedPageScrollY = window.scrollY;
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
    } else if (!hasOpenPopup && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow;
        document.documentElement.style.overflow = savedRootOverflow;
        window.scrollTo(savedPageScrollX, savedPageScrollY);
        savedBodyOverflow = null;
        savedRootOverflow = null;
    }
}

function moveMemberPopup(currentId, direction) {
    if (displayedMemberIds.length < 2) return;
    const currentIndex = displayedMemberIds.indexOf(currentId);
    if (currentIndex < 0) return;
    const nextIndex = (currentIndex + direction + displayedMemberIds.length) % displayedMemberIds.length;
    const nextPopup = document.getElementById(displayedMemberIds[nextIndex]);
    if (!nextPopup) return;
    const currentPopup = document.getElementById(currentId);
    if (currentPopup) currentPopup.style.display = "none";
    nextPopup.style.display = "block";
}

function configurePopupNavigation(popup) {
    if (popup.dataset.navigationConfigured === "true") return;
    popup.dataset.navigationConfigured = "true";
    popup.querySelectorAll(".member-popup-nav__button").forEach(button => {
        button.removeAttribute("onclick");
        button.onclick = event => {
            event.preventDefault();
            const direction = button.classList.contains("member-popup-nav__button--prev") ? -1 : 1;
            moveMemberPopup(popup.id, direction);
        };
    });
}

function preparePopup(popup) {
    if (popup.dataset.popupPrepared === "true") return;
    popup.dataset.popupPrepared = "true";
    const box = popup.querySelector(".member_popup_box");
    const close = popup.querySelector(".closebtn");
    if (box && close && close.parentElement !== box) box.prepend(close);
    if (popup.parentElement !== document.body) document.body.append(popup);
    popup.addEventListener("click", event => {
        if (event.target === popup) popup.style.display = "none";
    });
    popup.addEventListener("keydown", event => {
        if (event.key === "Escape") popup.style.display = "none";
    });
    new MutationObserver(syncPopupPageLock).observe(popup, {
        attributes: true,
        attributeFilter: ["style"]
    });
}

function setCareerList(container, items) {
    if (!container) return;
    container.replaceChildren();
    for (const item of items) {
        const line = document.createElement("li");
        line.classList.toggle("career-current", item.trimStart().startsWith("(현)"));
        line.textContent = item;
        container.append(line);
    }
}

function createPopup(profile) {
    const popup = document.createElement("div");
    popup.className = "member_popup";
    popup.id = profile.id;
    popup.style.display = "none";
    const close = document.createElement("a");
    close.href = "#none";
    close.className = "closebtn";
    close.textContent = "×";
    close.setAttribute("aria-label", "상세보기 닫기");
    close.addEventListener("click", event => {
        event.preventDefault();
        popup.style.display = "none";
    });
    const box = document.createElement("div");
    box.className = "member_popup_box";
    const navigation = document.createElement("div");
    navigation.className = "member-popup-nav";
    for (const [direction, label, glyph] of [["prev", "이전 구성원", "‹"], ["next", "다음 구성원", "›"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `member-popup-nav__button member-popup-nav__button--${direction}`;
        button.setAttribute("aria-label", label);
        button.textContent = glyph;
        navigation.append(button);
    }
    const info = document.createElement("div");
    info.className = "member_popup_info";
    const photoWrap = document.createElement("div");
    photoWrap.className = "popup_photo";
    const image = document.createElement("img");
    image.alt = `${profile.name} 사진`;
    image.style.borderRadius = "50%";
    photoWrap.append(image);
    const text = document.createElement("div");
    text.className = "popup_text";
    const heading = document.createElement("h3");
    const role = document.createElement("span");
    role.textContent = profile.role || "";
    heading.append(role, document.createTextNode(profile.name));
    const career = document.createElement("div");
    career.className = "career";
    const title = document.createElement("h4");
    title.textContent = "학력 및 경력";
    const list = document.createElement("ul");
    career.append(title, list);
    text.append(heading, career);
    info.append(photoWrap, text);
    box.append(navigation, info);
    popup.append(close, box);
    preparePopup(popup);
    return popup;
}

function createCard(profile) {
    const card = document.createElement("li");
    card.dataset.memberId = profile.id;
    const image = document.createElement("img");
    image.alt = `${profile.name} 사진`;
    const heading = document.createElement("h3");
    const role = document.createElement("span");
    role.textContent = profile.role || "";
    heading.append(role, document.createTextNode(profile.name));
    const career = document.createElement("div");
    career.className = "career";
    const detail = document.createElement("div");
    detail.className = "btn_view_180";
    const link = document.createElement("a");
    link.href = "#none";
    link.addEventListener("click", event => event.preventDefault());
    const detailIcon = document.createElement("img");
    detailIcon.src = "/images/common/ico_search_w.png";
    detailIcon.alt = "보기";
    link.append(detailIcon, document.createTextNode("상세보기"));
    detail.append(link);
    card.append(image, heading, career, detail);
    return card;
}

function updateProfileOnPage(profile, index) {
    profiles.set(profile.id, profile);
    const contents = document.querySelector("#contents");
    let popup = document.getElementById(profile.id);
    if (!popup) popup = createPopup(profile);
    configurePopupNavigation(popup);
    const popupImage = popup.querySelector(".popup_photo img");
    const popupHeading = popup.querySelector(".popup_text h3");
    const popupRole = popupHeading?.querySelector("span");
    const popupCareer = popup.querySelector(".career ul");
    if (popupImage) {
        popupImage.src = profile.photo_url || DEFAULT_MEMBER_PHOTO;
        popupImage.alt = `${profile.name} 사진`;
    }
    if (popupRole) popupRole.textContent = profile.role;
    if (popupHeading) {
        for (const node of [...popupHeading.childNodes]) {
            if (node.nodeType === Node.TEXT_NODE) node.remove();
        }
        popupHeading.append(document.createTextNode(profile.name));
    }
    setCareerList(popupCareer, profile.career_items);

    const cardList = contents?.querySelector("#info_box ul.member:not(.member_roll)");
    if (!cardList) return;
    let card = cardList.children[index];
    if (!card) {
        card = createCard(profile);
        cardList.append(card);
    }
    card.dataset.memberId = profile.id;
    card.removeAttribute("onclick");
    card.onclick = () => {
        const currentPopup = document.getElementById(profile.id);
        if (currentPopup) currentPopup.style.display = "block";
    };

    const image = card.querySelector(":scope > img");
    const heading = card.querySelector(":scope > h3");
    const role = heading?.querySelector("span");
    const career = card.querySelector(":scope > .career");
    if (image) {
        image.src = profile.photo_url || DEFAULT_MEMBER_PHOTO;
        image.alt = `${profile.name} 사진`;
    }
    if (role) role.textContent = profile.role;
    if (heading) {
        for (const node of [...heading.childNodes]) {
            if (node.nodeType === Node.TEXT_NODE) node.remove();
        }
        heading.append(document.createTextNode(profile.name));
    }
    if (career) {
        career.replaceChildren();
        for (const item of profile.career_items.slice(0, 3)) {
            const line = document.createElement("span");
            line.className = "career-preview-line";
            line.textContent = item;
            career.append(line);
        }
    }
}

async function loadProfiles() {
    if (!supabase) return;
    const { data, error } = await supabase
        .from("members")
        .select("id,name,role,photo_url,career_items,sort_order")
        .neq("role", "연구원")
        .order("sort_order", { ascending: true });
    if (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error.message);
        return;
    }
    const displayedProfiles = (data || []).filter(profile => String(profile.role || "").trim() !== "연구원");
    displayedMemberIds = displayedProfiles.map(profile => profile.id);
    displayedProfiles.forEach(updateProfileOnPage);
    const activeIds = new Set(displayedProfiles.map(profile => profile.id));
    const cardList = document.querySelector("#info_box ul.member:not(.member_roll)");
    [...(cardList?.children || [])].forEach(card => {
        if (!activeIds.has(card.dataset.memberId)) card.remove();
    });
    document.querySelectorAll(".member_popup").forEach(popup => {
        preparePopup(popup);
        if (!activeIds.has(popup.id)) popup.remove();
    });
}

if (supabase) {
    await loadProfiles();
    window.addEventListener("storage", event => {
        if (event.key === ORDER_CHANGE_SIGNAL_KEY) void loadProfiles();
    });
}
