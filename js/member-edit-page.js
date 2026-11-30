import { supabase } from "./supabase-client.js";

const status = document.querySelector("#member-edit-status");
const loginForm = document.querySelector("#member-edit-login");
const logoutButton = document.querySelector("#member-edit-logout");
const profileForm = document.querySelector("#member-profile-form");
const profileSelectorWrap = document.querySelector("#member-profile-selector-wrap");
const profileSelector = document.querySelector("#member-profile-selector");
const photoPreview = document.querySelector("#member-profile-photo-preview");
const message = document.querySelector("#member-profile-message");
const inviteForm = document.querySelector("#member-invite-form");

let profiles = [];
let activeProfile = null;
let activeUser = null;
let access = null;
let loginAllowed = false;

function setStatus(value) {
    status.textContent = value;
}

function canEdit() {
    return Boolean(access?.is_admin || access?.member_id);
}

function renderProfile(profile) {
    if (!profile) return;
    activeProfile = profile;
    profileForm.elements.name.value = profile.name;
    profileForm.elements.role.value = profile.role;
    profileForm.elements.career_items.value = profile.career_items.join("\n");
    profileForm.elements.photo.value = "";
    photoPreview.src = profile.photo_url;
    photoPreview.hidden = !profile.photo_url;
    message.textContent = "";
}

function renderProfiles() {
    const editableProfiles = access.is_admin
        ? profiles
        : profiles.filter(profile => profile.id === access.member_id);

    if (!editableProfiles.length) {
        profileForm.hidden = true;
        setStatus("수정할 수 있는 프로필이 연결되어 있지 않습니다. 관리자에게 문의해 주세요.");
        return;
    }

    profileSelector.replaceChildren();
    for (const profile of editableProfiles) {
        const option = document.createElement("option");
        option.value = profile.id;
        option.textContent = `${profile.name} · ${profile.role}`;
        profileSelector.append(option);
    }
    profileSelectorWrap.hidden = !access.is_admin;
    profileSelector.value = editableProfiles[0].id;
    renderProfile(editableProfiles[0]);
    profileForm.hidden = false;
    setStatus(access.is_admin
        ? "관리자 로그인됨 · 모든 구성원의 프로필을 수정할 수 있습니다."
        : "구성원 로그인됨 · 본인 프로필을 수정할 수 있습니다.");
}

async function loadEditor() {
    if (!activeUser || !supabase) return;

    const { data: accessData, error: accessError } = await supabase
        .from("member_access")
        .select("member_id,is_admin")
        .eq("user_id", activeUser.id)
        .maybeSingle();
    if (accessError) {
        setStatus(`편집 권한을 확인하지 못했습니다: ${accessError.message}`);
        return;
    }
    access = accessData;
    if (!canEdit()) {
        profileForm.hidden = true;
        setStatus("로그인 계정에 프로필 편집 권한이 없습니다. 관리자에게 문의해 주세요.");
        return;
    }

    const { data, error } = await supabase
        .from("members")
        .select("id,name,role,photo_url,career_items,sort_order")
        .order("sort_order", { ascending: true });
    if (error) {
        setStatus(`프로필을 불러오지 못했습니다: ${error.message}`);
        return;
    }
    profiles = data || [];
    renderProfiles();
}

async function updateSession(session) {
    activeUser = session?.user ?? null;
    access = null;
    profileForm.hidden = true;
    logoutButton.hidden = !activeUser;

    if (!supabase) {
        loginForm.hidden = true;
        setStatus("프로필 편집을 시작하려면 Supabase 설정이 필요합니다.");
        return;
    }
    if (activeUser) {
        loginForm.hidden = true;
        setStatus("편집 권한을 확인하고 있습니다.");
        await loadEditor();
    } else if (loginAllowed) {
        loginForm.hidden = false;
        setStatus("초대받은 이메일로 로그인 링크를 받아 주세요.");
    } else {
        loginForm.hidden = true;
        setStatus("보안을 위해 지정된 네트워크에서만 구성원 로그인을 시작할 수 있습니다.");
    }
}

async function checkLoginAllowed() {
    try {
        const response = await fetch("/api/member-login-access", { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        loginAllowed = result.allowed === true;
    } catch {
        loginAllowed = false;
    }
}

profileSelector.addEventListener("change", () => {
    renderProfile(profiles.find(profile => profile.id === profileSelector.value));
});

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase || !loginAllowed) return;
    const button = loginForm.querySelector("button[type=submit]");
    button.disabled = true;
    setStatus("로그인 링크를 보내고 있습니다.");
    try {
        try {
            localStorage.setItem("polalabMemberEditAfterLogin", "true");
        } catch {
            // Login can still complete; the member directory remains the callback fallback.
        }
        const { error } = await supabase.auth.signInWithOtp({
            email: loginForm.elements.email.value.trim(),
            options: {
                shouldCreateUser: false,
                emailRedirectTo: `${window.location.origin}/member.html`
            }
        });
        if (error) throw error;
        setStatus("등록된 이메일로 로그인 링크를 보냈습니다.");
    } catch (error) {
        try {
            localStorage.removeItem("polalabMemberEditAfterLogin");
        } catch {
            // Ignore blocked local storage.
        }
        const rateLimited = error.status === 429
            || error.code === "over_email_send_rate_limit"
            || /email rate limit exceeded/i.test(error.message || "");
        setStatus(rateLimited
            ? "이메일 발송 한도에 도달했습니다. 잠시 후 다시 시도하거나 사용자 지정 SMTP를 설정해 주세요."
            : `로그인 링크를 보내지 못했습니다: ${error.message || "네트워크를 확인해 주세요."}`);
    } finally {
        button.disabled = false;
    }
});

inviteForm.addEventListener("submit", event => {
    event.preventDefault();
    const name = inviteForm.elements.name.value.trim();
    const email = inviteForm.elements.email.value.trim();
    const reason = inviteForm.elements.reason.value.trim();
    const subject = encodeURIComponent("홈페이지 구성원 편집 권한 초대 요청");
    const body = encodeURIComponent(`이름: ${name}\n이메일: ${email}\n\n요청 내용:\n${reason}`);
    window.location.href = `mailto:polalab2019@gmail.com?subject=${subject}&body=${body}`;
});

logoutButton.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setStatus(`로그아웃하지 못했습니다: ${error.message}`);
});

profileForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase || !activeProfile || !canEdit()) return;

    const submit = profileForm.querySelector("button[type=submit]");
    submit.disabled = true;
    message.textContent = "저장 중입니다.";
    let uploadedObjectPath = null;

    try {
        const photo = profileForm.elements.photo.files[0];
        let photoUrl = activeProfile.photo_url;
        if (photo) {
            const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
            if (!allowedTypes.includes(photo.type) || photo.size > 5 * 1024 * 1024) {
                throw new Error("JPG, PNG 또는 WebP 사진을 5MB 이하로 선택해 주세요.");
            }
            const extension = photo.type === "image/jpeg" ? "jpg" : photo.type.split("/")[1];
            uploadedObjectPath = `${activeProfile.id}/${crypto.randomUUID()}.${extension}`;
            const { error: uploadError } = await supabase.storage
                .from("member-photos")
                .upload(uploadedObjectPath, photo, { contentType: photo.type, upsert: false });
            if (uploadError) throw uploadError;
            photoUrl = supabase.storage.from("member-photos").getPublicUrl(uploadedObjectPath).data.publicUrl;
        }

        const payload = {
            name: profileForm.elements.name.value.trim(),
            role: profileForm.elements.role.value.trim(),
            photo_url: photoUrl,
            career_items: profileForm.elements.career_items.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        };
        const { data, error } = await supabase
            .from("members")
            .update(payload)
            .eq("id", activeProfile.id)
            .select("id,name,role,photo_url,career_items,sort_order")
            .single();
        if (error) throw error;

        profiles = profiles.map(profile => profile.id === data.id ? data : profile);
        renderProfile(data);
        message.textContent = "저장했습니다. 공개 프로필에 반영되었습니다.";
    } catch (error) {
        if (uploadedObjectPath) {
            await supabase.storage.from("member-photos").remove([uploadedObjectPath]);
        }
        message.textContent = `저장하지 못했습니다: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});

await checkLoginAllowed();
if (supabase) {
    const { data: { session } } = await supabase.auth.getSession();
    await updateSession(session);
    supabase.auth.onAuthStateChange((_event, nextSession) => {
        queueMicrotask(() => updateSession(nextSession));
    });
} else {
    updateSession(null);
}
