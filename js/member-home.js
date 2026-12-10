import { supabase } from "./supabase-client.js";

const carousel = document.querySelector(".member_roll");
const defaultPhoto = "/images/default-member.svg";
const visibleSlideCount = 5;
const AUTO_RELOAD_KEY = "polalabMemberHomeAutoReloadCount";
const MAX_AUTO_RELOADS = 2;
const LOAD_TIMEOUT_MS = 5000;
const profilesById = new Map();
let profilePopup;
let previousFocus;
let previousBodyOverflow = "";
let pointerStart;
let ignoreClickUntil = 0;

function closeProfilePopup() {
    if (!profilePopup) return;
    profilePopup.style.display = "none";
    profilePopup.setAttribute("aria-hidden", "true");
    document.body.style.overflow = previousBodyOverflow;
    previousFocus?.focus?.();
}

function createProfilePopup() {
    const popup = document.createElement("div");
    popup.className = "member_popup homepage-member-popup";
    popup.setAttribute("role", "dialog");
    popup.setAttribute("aria-modal", "true");
    popup.setAttribute("aria-hidden", "true");
    popup.setAttribute("aria-labelledby", "homepage-member-popup-title");
    popup.style.display = "none";

    const box = document.createElement("div");
    box.className = "member_popup_box";
    const info = document.createElement("div");
    info.className = "member_popup_info";

    const photo = document.createElement("div");
    photo.className = "popup_photo";
    const image = document.createElement("img");
    image.alt = "";
    addPhotoFallback(image);
    photo.append(image);

    const text = document.createElement("div");
    text.className = "popup_text";
    const heading = document.createElement("h3");
    heading.id = "homepage-member-popup-title";
    const role = document.createElement("span");
    heading.append(role);
    const name = document.createElement("span");
    name.className = "homepage-member-popup__name";
    heading.append(name);

    const career = document.createElement("div");
    career.className = "career";
    const careerTitle = document.createElement("h4");
    careerTitle.textContent = "학력 및 경력";
    const careerList = document.createElement("ul");
    career.append(careerTitle, careerList);
    text.append(heading, career);
    info.append(photo, text);
    box.append(info);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "closebtn";
    close.textContent = "×";
    close.setAttribute("aria-label", "프로필 상세 닫기");
    close.addEventListener("click", closeProfilePopup);
    popup.addEventListener("click", event => {
        if (event.target === popup) closeProfilePopup();
    });
    popup.addEventListener("keydown", event => {
        if (event.key === "Escape") closeProfilePopup();
    });
    popup.append(close, box);
    document.body.append(popup);
    return popup;
}

function openProfilePopup(memberId, triggerCard) {
    const profile = profilesById.get(memberId);
    if (!profile) return;
    profilePopup ||= createProfilePopup();

    const image = profilePopup.querySelector(".popup_photo img");
    image.src = profile.photo_url || defaultPhoto;
    image.alt = `${profile.name} 사진`;
    const heading = profilePopup.querySelector("h3");
    heading.querySelector("span").textContent = profile.role || "";
    heading.querySelector(".homepage-member-popup__name").textContent = profile.name || "";

    const careerList = profilePopup.querySelector(".career ul");
    careerList.replaceChildren();
    const items = Array.isArray(profile.career_items) ? profile.career_items : [];
    items.forEach(item => {
        const line = document.createElement("li");
        line.textContent = item;
        careerList.append(line);
    });

    previousFocus = triggerCard?.isConnected
        ? triggerCard
        : [...(carousel?.querySelectorAll(".slide[data-id]") || [])]
            .find(card => card.dataset.id === memberId) || null;
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    profilePopup.style.display = "block";
    profilePopup.setAttribute("aria-hidden", "false");
    profilePopup.querySelector(".closebtn").focus();
}

document.addEventListener("pointerdown", event => {
    const card = event.target.closest?.(".member_roll .slide");
    if (!card || card.classList.contains("member-placeholder")) {
        pointerStart = null;
        return;
    }
    pointerStart = { memberId: card.dataset.id, x: event.clientX, y: event.clientY };
});

document.addEventListener("pointerup", event => {
    if (!pointerStart) return;
    const start = pointerStart;
    pointerStart = null;
    const card = event.target.closest?.(".member_roll .slide");
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (card?.dataset.id !== start.memberId || moved >= 5) {
        ignoreClickUntil = performance.now() + 500;
    }
});

document.addEventListener("pointercancel", () => {
    pointerStart = null;
});

document.addEventListener("click", event => {
    const card = event.target.closest?.(".member_roll .slide");
    if (!card || card.classList.contains("member-placeholder")) return;
    if (performance.now() < ignoreClickUntil) {
        ignoreClickUntil = 0;
        return;
    }
    openProfilePopup(card.dataset.id, card);
});

document.addEventListener("keydown", event => {
    const card = event.target.closest?.(".member_roll .slide");
    if (!card || card.classList.contains("member-placeholder")) return;
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openProfilePopup(card.dataset.id, card);
    }
});

function showDefaultCards() {
    if (!carousel) return;
    carousel.replaceChildren(...Array.from({ length: visibleSlideCount }, createPlaceholderCard));
    carousel.setAttribute("aria-busy", "false");
    initializeCarousel(0);
}

function scheduleSlowLoadRecovery(onReload) {
    let timer;
    try {
        timer = window.setTimeout(() => {
            try {
                const reloadCount = Number(sessionStorage.getItem(AUTO_RELOAD_KEY)) || 0;
                if (reloadCount >= MAX_AUTO_RELOADS) {
                    sessionStorage.removeItem(AUTO_RELOAD_KEY);
                    showDefaultCards();
                    return;
                }

                sessionStorage.setItem(AUTO_RELOAD_KEY, String(reloadCount + 1));
                onReload();
                window.location.reload();
            } catch {
                showDefaultCards();
            }
        }, LOAD_TIMEOUT_MS);
    } catch {
        timer = window.setTimeout(showDefaultCards, LOAD_TIMEOUT_MS);
    }

    return () => {
        window.clearTimeout(timer);
        try {
            sessionStorage.removeItem(AUTO_RELOAD_KEY);
        } catch {
            // 저장소 사용이 차단된 경우에는 현재 페이지의 타이머만 종료합니다.
        }
    };
}

function addPhotoFallback(image) {
    image.addEventListener("error", () => {
        image.src = defaultPhoto;
    }, { once: true });
}

function createProfileCard(profile) {
    const card = document.createElement("li");
    card.className = "slide";
    card.dataset.id = profile.id;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${profile.role ? `${profile.role} ` : ""}${profile.name} 상세 보기`);
    card.tabIndex = 0;

    const image = document.createElement("img");
    image.src = profile.photo_url || defaultPhoto;
    image.alt = `${profile.name} 사진`;
    image.loading = "lazy";
    addPhotoFallback(image);

    const heading = document.createElement("h3");
    const role = document.createElement("span");
    role.textContent = profile.role || "";
    heading.append(role, document.createTextNode(profile.name || ""));

    const career = document.createElement("div");
    career.className = "career";
    const items = Array.isArray(profile.career_items) ? profile.career_items : [];
    items.forEach((item, index) => {
        if (index) career.append(document.createElement("br"));
        career.append(document.createTextNode(item));
    });

    card.append(image, heading, career);
    return card;
}

function createPlaceholderCard() {
    const card = document.createElement("li");
    card.className = "slide member-placeholder";
    card.setAttribute("aria-hidden", "true");

    const image = document.createElement("img");
    image.src = defaultPhoto;
    image.alt = "";

    const heading = document.createElement("h3");
    const role = document.createElement("span");
    role.textContent = "";
    heading.append(role, document.createTextNode("\u00a0"));

    const career = document.createElement("div");
    career.className = "career";
    for (let index = 0; index < 3; index += 1) career.append(document.createElement("br"));

    card.append(image, heading, career);
    return card;
}

function initializeCarousel(profileCount) {
    const $ = window.jQuery;
    if (!$?.fn?.bxSlider || !carousel) return;

    const wrapper = $(carousel).bxSlider({
        slideWidth: 2000,
        slideMargin: 80,
        minSlides: visibleSlideCount,
        maxSlides: visibleSlideCount,
        moveSlides: 1,
        pager: profileCount > visibleSlideCount,
        controls: profileCount > visibleSlideCount,
        auto: profileCount > visibleSlideCount,
        useCSS: true,
        easing: "ease-in-out",
        speed: 600,
        pause: 3500,
        autoHover: true,
        touchEnabled: true
    });

    wrapper.closest(".bx-wrapper")?.style.setProperty("--member-arrow-gap-position", "20%");
}

async function loadProfiles() {
    if (!carousel) return;
    if (!supabase) {
        showDefaultCards();
        return;
    }

    carousel.setAttribute("aria-busy", "true");
    let reloadStarted = false;
    const cancelSlowLoadRecovery = scheduleSlowLoadRecovery(() => {
        reloadStarted = true;
    });
    let response;
    try {
        response = await supabase
            .from("members")
            .select("id,name,role,photo_url,career_items,sort_order")
            .order("sort_order", { ascending: true });
    } catch (error) {
        if (!reloadStarted) cancelSlowLoadRecovery();
        console.error("구성원 프로필을 불러오지 못했습니다.", error);
        if (!reloadStarted) showDefaultCards();
        return;
    }
    if (reloadStarted) return;
    cancelSlowLoadRecovery();
    const { data, error } = response;

    if (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error.message);
        showDefaultCards();
        return;
    }

    const profiles = Array.isArray(data) ? data : [];
    profilesById.clear();
    profiles.forEach(profile => profilesById.set(profile.id, profile));
    const cards = profiles.map(createProfileCard);
    while (cards.length < visibleSlideCount) cards.push(createPlaceholderCard());
    carousel.replaceChildren(...cards);
    carousel.setAttribute("aria-busy", "false");
    initializeCarousel(profiles.length);
}

void loadProfiles();
