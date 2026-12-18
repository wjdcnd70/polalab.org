import { supabase } from "./supabase-client.js";

const carousel = document.querySelector(".member_roll");
const defaultPhoto = "/images/default-member.svg";
const visibleSlideCount = 5;
const profileCacheKey = "polalab.homepage.member-profiles.v1";
const profilesById = new Map();
let profilePopup;
let currentPopupMemberId = null;
let previousFocus;
let previousBodyOverflow = "";
let previousRootOverflow = "";
let previousPageScrollX = 0;
let previousPageScrollY = 0;
let homeRenderMarked = false;
let carouselInitialized = false;

function markHomeRendered() {
    if (!carousel || homeRenderMarked) return;
    homeRenderMarked = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
        document.documentElement.dataset.memberHomeRendered = "true";
        window.dispatchEvent(new Event("polalab:member-home-rendered"));
    }));
}

function closeProfilePopup() {
    if (!profilePopup) return;
    profilePopup.style.display = "none";
    profilePopup.setAttribute("aria-hidden", "true");
    document.body.style.overflow = previousBodyOverflow;
    document.documentElement.style.overflow = previousRootOverflow;
    window.scrollTo(previousPageScrollX, previousPageScrollY);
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
    const navigation = document.createElement("div");
    navigation.className = "member-popup-nav";
    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "member-popup-nav__button member-popup-nav__button--prev";
    previous.textContent = "‹";
    previous.setAttribute("aria-label", "이전 구성원");
    previous.addEventListener("click", () => navigateProfilePopup(-1));
    const next = document.createElement("button");
    next.type = "button";
    next.className = "member-popup-nav__button member-popup-nav__button--next";
    next.textContent = "›";
    next.setAttribute("aria-label", "다음 구성원");
    next.addEventListener("click", () => navigateProfilePopup(1));
    navigation.append(previous, next);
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
    info.append(photo, text);
    box.append(info, navigation, close);
    popup.append(box);
    document.body.append(popup);
    return popup;
}

function openProfilePopup(memberId, triggerCard) {
    const profile = profilesById.get(memberId);
    if (!profile) return;
    profilePopup ||= createProfilePopup();
    currentPopupMemberId = memberId;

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
        line.classList.toggle("career-current", item.trimStart().startsWith("(현)"));
        line.textContent = item;
        careerList.append(line);
    });

    previousFocus = triggerCard?.isConnected
        ? triggerCard
        : [...(carousel?.querySelectorAll(".slide[data-id]") || [])]
            .find(card => card.dataset.id === memberId) || null;
    previousBodyOverflow = document.body.style.overflow;
    previousRootOverflow = document.documentElement.style.overflow;
    previousPageScrollX = window.scrollX;
    previousPageScrollY = window.scrollY;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    profilePopup.style.display = "block";
    profilePopup.setAttribute("aria-hidden", "false");
    profilePopup.querySelector(".closebtn").focus();
}

function navigateProfilePopup(direction) {
    const memberIds = [...profilesById.keys()];
    const currentIndex = memberIds.indexOf(currentPopupMemberId);
    if (memberIds.length < 2 || currentIndex < 0) return;
    const nextIndex = (currentIndex + direction + memberIds.length) % memberIds.length;
    openProfilePopup(memberIds[nextIndex], null);
}

carousel?.addEventListener("click", event => {
    const card = event.target.closest?.(".member_roll .slide[data-id]");
    if (!card || card.classList.contains("member-placeholder")) return;
    openProfilePopup(card.dataset.id, card);
}, true);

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
    markHomeRendered();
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
    card.draggable = false;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${profile.role ? `${profile.role} ` : ""}${profile.name} 상세 보기`);
    card.tabIndex = 0;

    const image = document.createElement("img");
    image.src = profile.photo_url || defaultPhoto;
    image.alt = `${profile.name} 사진`;
    image.loading = "lazy";
    image.draggable = false;
    addPhotoFallback(image);

    const heading = document.createElement("h3");
    const role = document.createElement("span");
    role.textContent = profile.role || "";
    heading.append(role, document.createTextNode(profile.name || ""));

    const career = document.createElement("div");
    career.className = "career";
    const items = Array.isArray(profile.career_items) ? profile.career_items.slice(0, 3) : [];
    items.forEach(item => {
        const line = document.createElement("span");
        line.className = "career-preview-line";
        line.textContent = item;
        career.append(line);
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

    const options = {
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
        touchEnabled: false
    };

    if (carouselInitialized) {
        const slider = $(carousel).data("bxSlider");
        slider?.reloadSlider?.(options);
    } else {
        $(carousel).bxSlider(options);
        carouselInitialized = true;
    }

    carousel.closest(".bx-wrapper")?.style?.setProperty("--member-arrow-gap-position", "20%");
}

function renderProfiles(profiles) {
    profiles = profiles.filter(profile => String(profile.role || "").trim() !== "연구원");
    profilesById.clear();
    profiles.forEach(profile => profilesById.set(profile.id, profile));
    const cards = profiles.map(createProfileCard);
    while (cards.length < visibleSlideCount) cards.push(createPlaceholderCard());
    carousel.replaceChildren(...cards);
    carousel.setAttribute("aria-busy", "false");
    initializeCarousel(profiles.length);
    markHomeRendered();
}

function readCachedProfiles() {
    try {
        const cached = JSON.parse(localStorage.getItem(profileCacheKey) || "null");
        if (!Array.isArray(cached) || !cached.every(profile => profile && profile.id && profile.name)) return null;
        return cached;
    } catch {
        return null;
    }
}

function saveCachedProfiles(profiles) {
    try {
        localStorage.setItem(profileCacheKey, JSON.stringify(profiles));
    } catch {
        // 저장 공간을 사용할 수 없어도 서버에서 받은 정보는 화면에 표시합니다.
    }
}

async function loadProfiles() {
    if (!carousel) return;
    const cachedProfiles = readCachedProfiles();
    if (cachedProfiles) renderProfiles(cachedProfiles);

    if (!supabase) {
        if (!cachedProfiles) showDefaultCards();
        return;
    }

    if (!cachedProfiles) carousel.setAttribute("aria-busy", "true");
    let response;
    try {
        response = await supabase
            .from("members")
            .select("id,name,role,photo_url,career_items,sort_order")
            .neq("role", "연구원")
            .order("sort_order", { ascending: true });
    } catch (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error);
        if (!cachedProfiles) showDefaultCards();
        return;
    }
    const { data, error } = response;

    if (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error.message);
        if (!cachedProfiles) showDefaultCards();
        return;
    }

    const profiles = Array.isArray(data) ? data : [];
    saveCachedProfiles(profiles);
    renderProfiles(profiles);
}

window.addEventListener("polalab:member-home-retries-exhausted", showDefaultCards, { once: true });
void loadProfiles();
