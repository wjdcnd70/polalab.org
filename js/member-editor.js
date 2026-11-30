import { supabase } from "./supabase-client.js";

const status = document.querySelector("#member-account-status");
const loginToggle = document.querySelector("#member-login-toggle");
const loginForm = document.querySelector("#member-login-form");
const inviteToggle = document.querySelector("#member-invite-toggle");
const inviteForm = document.querySelector("#member-invite-form");
const logoutButton = document.querySelector("#member-logout");
const editorPageLink = document.querySelector("#member-editor-link");
const editor = document.querySelector("#member-editor");
const editorForm = document.querySelector("#member-editor-form");
const editorMessage = document.querySelector("#member-editor-message");
const profiles = new Map();
let activeUser = null;
let access = null;
let editingId = null;
let loginMenuAllowed = false;

function setStatus(message) {
    if (status) status.textContent = message;
}

async function checkLoginMenuAccess() {
    if (!loginToggle) return;
    loginToggle.hidden = true;
    try {
        const response = await fetch("/api/member-login-access", {
            headers: { accept: "application/json" },
            cache: "no-store"
        });
        if (!response.ok) return;
        const result = await response.json();
        loginMenuAllowed = result.allowed === true;
        if (!loginMenuAllowed && loginForm) loginForm.hidden = true;
        loginToggle.hidden = !loginMenuAllowed || Boolean(activeUser);
    } catch {
        loginMenuAllowed = false;
    }
}

function setCareerList(container, items) {
    if (!container) return;
    container.replaceChildren();
    for (const item of items) {
        const line = document.createElement("li");
        line.textContent = item;
        container.append(line);
    }
}

function updateProfileOnPage(profile) {
    profiles.set(profile.id, profile);
    const popup = document.getElementById(profile.id);
    const popupImage = popup?.querySelector(".popup_photo img");
    const popupHeading = popup?.querySelector(".popup_text h3");
    const popupRole = popupHeading?.querySelector("span");
    const popupCareer = popup?.querySelector(".career ul");
    if (popupImage) {
        popupImage.src = profile.photo_url;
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

    const cardList = document.querySelector("#info_box ul.member:not(.member_roll)");
    const card = cardList?.children[[...profiles.keys()].indexOf(profile.id)];
    if (card) {
        const image = card.querySelector(":scope > img");
        const heading = card.querySelector(":scope > h3");
        const role = heading?.querySelector("span");
        const career = card.querySelector(":scope > .career");
        if (image) {
            image.src = profile.photo_url;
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
            for (const [index, item] of profile.career_items.slice(0, 3).entries()) {
                if (index) career.append(document.createElement("br"));
                career.append(document.createTextNode(item));
            }
        }
    }
}

function addEditButtons() {
    const cardList = document.querySelector("#info_box ul.member:not(.member_roll)");
    if (!cardList) return;
    [...cardList.children].forEach((card, index) => {
        const profileId = [...profiles.keys()][index];
        const canEdit = access?.is_admin || access?.member_id === profileId;
        if (!canEdit || card.querySelector("[data-edit-profile]")) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "member-card-edit";
        button.dataset.editProfile = profileId;
        button.textContent = "프로필 수정";
        button.addEventListener("click", event => {
            event.stopPropagation();
            openEditor(profileId);
        });
        card.append(button);
    });
}

async function loadProfiles() {
    if (!supabase) return;
    const { data, error } = await supabase
        .from("members")
        .select("id,name,role,photo_url,career_items,sort_order")
        .order("sort_order", { ascending: true });
    if (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error.message);
        setStatus("저장된 프로필을 불러오지 못했습니다. 기존 공개 프로필을 표시합니다.");
        return;
    }
    data.forEach(updateProfileOnPage);
}

async function refreshSession(session) {
    activeUser = session?.user ?? null;
    access = null;
    document.querySelectorAll("[data-edit-profile]").forEach(button => button.remove());

    if (activeUser && supabase) {
        const { data, error } = await supabase
            .from("member_access")
            .select("member_id,is_admin")
            .eq("user_id", activeUser.id)
            .maybeSingle();
        if (!error) access = data;
        if (access?.is_admin) setStatus("관리자 로그인됨 · 모든 구성원의 프로필을 수정할 수 있습니다.");
        else if (access?.member_id) setStatus("구성원 로그인됨 · 본인 프로필을 수정할 수 있습니다.");
        else setStatus("로그인 계정에 프로필 권한이 연결되어 있지 않습니다. 관리자에게 문의하세요.");
    } else {
        setStatus(supabase ? "구성원 프로필은 로그인 후 수정할 수 있습니다." : "편집 기능을 사용하려면 Supabase 스테이징 설정이 필요합니다.");
    }

    if (loginToggle) loginToggle.hidden = !loginMenuAllowed || Boolean(activeUser);
    if (logoutButton) logoutButton.hidden = !activeUser;
    if (editorPageLink) editorPageLink.hidden = !(activeUser && (access?.is_admin || access?.member_id));
    if (loginForm && activeUser) loginForm.hidden = true;
    addEditButtons();

    if (activeUser) {
        try {
            const returnToEditor = localStorage.getItem("polalabMemberEditAfterLogin") === "true";
            if (returnToEditor) {
                localStorage.removeItem("polalabMemberEditAfterLogin");
                if (access?.is_admin || access?.member_id) {
                    window.location.assign("/member-edit.html");
                }
            }
        } catch {
            // A blocked local storage must not interrupt profile access.
        }
    }
}

function openEditor(profileId) {
    const profile = profiles.get(profileId);
    if (!profile || !editor) return;
    editingId = profileId;
    editorForm.elements.name.value = profile.name;
    editorForm.elements.role.value = profile.role;
    editorForm.elements.career_items.value = profile.career_items.join("\n");
    editorForm.elements.photo.value = "";
    editorMessage.textContent = "";
    editor.showModal();
}

loginToggle?.addEventListener("click", () => {
    if (!supabase) {
        setStatus("스테이징 Supabase 주소와 공개 키가 아직 설정되지 않았습니다.");
        return;
    }
    loginForm.hidden = !loginForm.hidden;
});

inviteToggle?.addEventListener("click", () => {
    const isOpening = inviteForm.hidden;
    inviteForm.hidden = !isOpening;
    inviteToggle.setAttribute("aria-expanded", String(isOpening));
    if (isOpening) inviteForm.querySelector("input")?.focus();
});

inviteForm?.addEventListener("submit", event => {
    event.preventDefault();
    const name = inviteForm.elements.name.value.trim();
    const email = inviteForm.elements.email.value.trim();
    const reason = inviteForm.elements.reason.value.trim();
    const subject = encodeURIComponent("홈페이지 구성원 편집 권한 초대 요청");
    const body = encodeURIComponent(`이름: ${name}\n이메일: ${email}\n\n요청 내용:\n${reason}`);
    window.location.href = `mailto:polalab2019@gmail.com?subject=${subject}&body=${body}`;
});

loginForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase) return;
    const button = loginForm.querySelector("button[type=submit]");
    button.disabled = true;
    setStatus("로그인 링크를 보내고 있습니다.");
    const email = loginForm.elements.email.value.trim();
    try {
        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                shouldCreateUser: false,
                emailRedirectTo: `${window.location.origin}${window.location.pathname}`
            }
        });
        if (error) {
            const rateLimited = error.status === 429
                || error.code === "over_email_send_rate_limit"
                || /email rate limit exceeded/i.test(error.message || "");
            setStatus(rateLimited
                ? "Supabase 기본 이메일 발송 한도에 도달했습니다. 프로젝트당 1시간 2통으로 제한됩니다. 한도 해제 후 다시 시도하거나 사용자 지정 SMTP를 설정해 주세요."
                : `로그인 링크 전송 실패: ${error.message || "잠시 후 다시 시도해 주세요."}`);
        } else {
            setStatus("등록된 이메일로 로그인 링크를 보냈습니다.");
        }
    } catch {
        setStatus("로그인 링크를 보내지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.");
    } finally {
        button.disabled = false;
    }
});

logoutButton?.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setStatus(`로그아웃하지 못했습니다: ${error.message}`);
});

document.querySelector("#member-editor-cancel")?.addEventListener("click", () => editor.close());

editorForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase || !editingId) return;
    const submit = editorForm.querySelector("button[type=submit]");
    submit.disabled = true;
    editorMessage.textContent = "저장 중입니다.";
    const photo = editorForm.elements.photo.files[0];
    let photoUrl = profiles.get(editingId).photo_url;
    let uploadedObjectPath = null;

    try {
        if (photo) {
            const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
            if (!allowedTypes.includes(photo.type) || photo.size > 5 * 1024 * 1024) {
                throw new Error("JPG, PNG, WebP 사진을 5MB 이하로 선택해 주세요.");
            }
            const extension = photo.type === "image/jpeg" ? "jpg" : photo.type.split("/")[1];
            const objectPath = `${editingId}/${crypto.randomUUID()}.${extension}`;
            uploadedObjectPath = objectPath;
            const { error: uploadError } = await supabase.storage
                .from("member-photos")
                .upload(objectPath, photo, { contentType: photo.type, upsert: false });
            if (uploadError) throw uploadError;
            photoUrl = supabase.storage.from("member-photos").getPublicUrl(objectPath).data.publicUrl;
        }

        const payload = {
            name: editorForm.elements.name.value.trim(),
            role: editorForm.elements.role.value.trim(),
            photo_url: photoUrl,
            career_items: editorForm.elements.career_items.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        };
        const { data, error } = await supabase
            .from("members")
            .update(payload)
            .eq("id", editingId)
            .select("id,name,role,photo_url,career_items,sort_order")
            .single();
        if (error) throw error;
        updateProfileOnPage(data);
        addEditButtons();
        editorMessage.textContent = "저장했습니다. 공개 프로필에 반영되었습니다.";
        setTimeout(() => editor.close(), 700);
    } catch (error) {
        if (uploadedObjectPath) {
            await supabase.storage.from("member-photos").remove([uploadedObjectPath]);
        }
        editorMessage.textContent = `저장하지 못했습니다: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});

if (supabase) {
    await loadProfiles();
    const { data: { session } } = await supabase.auth.getSession();
    await refreshSession(session);
    supabase.auth.onAuthStateChange((_event, session) => {
        queueMicrotask(() => refreshSession(session));
    });
} else {
    setStatus("프로필 편집을 시작하려면 Supabase 스테이징 프로젝트 설정이 필요합니다.");
}

void checkLoginMenuAccess();
