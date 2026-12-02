import { supabase } from "./supabase-client.js";
import { startMemberSessionTimeout } from "./member-session-timeout.js";

startMemberSessionTimeout(supabase);

const mainMenu = document.querySelector(".nav-wrap .nav ul.mainmenu");
const normalizePath = path => path.replace(/\/+$/, "").replace(/\.html?$/i, "") || "/";
const currentPath = normalizePath(window.location.pathname);
const mainDropdowns = [...(mainMenu?.querySelectorAll(".dropdown") || [])];
const activeDropdown = mainDropdowns.find(dropdown => {
    const item = dropdown.querySelector(":scope > .dropbtn");
    const destination = item?.getAttribute("onclick")?.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
    const destinations = [
        ...(destination ? [new URL(destination[1], window.location.href).pathname] : []),
        ...[...dropdown.querySelectorAll(":scope > .dropdown-content a[href]")]
            .map(link => new URL(link.href, window.location.href).pathname)
    ];
    return destinations.some(path => normalizePath(path) === currentPath);
});

if (activeDropdown) {
    mainDropdowns.forEach(dropdown => {
        const item = dropdown.querySelector(":scope > .dropbtn");
        const isActive = dropdown === activeDropdown;
        item?.classList.toggle("checked", isActive);
        if (isActive) item?.setAttribute("aria-current", "page");
        else item?.removeAttribute("aria-current");
    });
}

const donationMenu = [...(mainMenu?.querySelectorAll(":scope > .dropdown") || [])]
    .find(menu => menu.querySelector(":scope > .dropbtn")?.textContent.trim() === "후원하기");

if (mainMenu && donationMenu) {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = "/css/member-login-menu.css";
    document.head.append(stylesheet);

    const memberMenu = document.createElement("div");
    memberMenu.className = "dropdown member-profile-menu";
    memberMenu.id = "member-profile-menu";
    memberMenu.hidden = true;

    const memberMenuItem = document.createElement("li");
    memberMenuItem.className = "dropbtn";
    const memberMenuLink = document.createElement("a");
    memberMenuLink.href = "/member-edit.html";
    memberMenuLink.textContent = "프로필 관리";
    const isProfileManagementPage = currentPath === normalizePath(new URL(memberMenuLink.href, window.location.href).pathname);
    memberMenuItem.classList.toggle("checked", isProfileManagementPage);
    if (isProfileManagementPage) memberMenuItem.setAttribute("aria-current", "page");
    memberMenuItem.append(memberMenuLink);
    memberMenu.append(memberMenuItem);
    donationMenu.after(memberMenu);

    const allMenuDonationLink = [...document.querySelectorAll('.menu_all a[href="donation.html"]')][0];
    let allMenuMemberLink = null;
    if (allMenuDonationLink) {
        allMenuMemberLink = document.createElement("a");
        allMenuMemberLink.id = "member-profile-menu-all-link";
        allMenuMemberLink.href = "/member-edit.html";
        allMenuMemberLink.textContent = "프로필 관리";
        allMenuMemberLink.hidden = true;
        allMenuDonationLink.after(allMenuMemberLink);
    }

    try {
        const response = await fetch("/api/member-login-access", {
            headers: { accept: "application/json" },
            cache: "no-store"
        });
        if (response.ok) {
            const { allowed } = await response.json();
            memberMenu.hidden = allowed !== true;
            if (allMenuMemberLink) allMenuMemberLink.hidden = allowed !== true;
        }
    } catch {
        // Keep the login entry hidden when the IP check cannot be completed.
    }
}
