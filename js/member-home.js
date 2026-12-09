import { supabase } from "./supabase-client.js";

const carousel = document.querySelector(".member_roll");
const defaultPhoto = "/images/default-member.svg";
const visibleSlideCount = 5;

function showMessage(message) {
    if (!carousel) return;
    const item = document.createElement("li");
    item.className = "member-loading";
    item.setAttribute("role", "status");
    item.textContent = message;
    carousel.replaceChildren(item);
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
        showMessage("구성원 목록을 불러오지 못했습니다.");
        return;
    }

    carousel.setAttribute("aria-busy", "true");
    const { data, error } = await supabase
        .from("members")
        .select("id,name,role,photo_url,career_items,sort_order")
        .order("sort_order", { ascending: true });

    if (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error.message);
        showMessage("구성원 목록을 불러오지 못했습니다.");
        carousel.setAttribute("aria-busy", "false");
        return;
    }

    const profiles = Array.isArray(data) ? data : [];
    const cards = profiles.map(createProfileCard);
    while (cards.length < visibleSlideCount) cards.push(createPlaceholderCard());
    carousel.replaceChildren(...cards);
    carousel.setAttribute("aria-busy", "false");
    initializeCarousel(profiles.length);
}

void loadProfiles();
