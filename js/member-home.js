import { supabase } from "./supabase-client.js";

const carousel = document.querySelector(".member_roll");
if (supabase && carousel) {
    const { data, error } = await supabase
        .from("members")
        .select("id,name,role,photo_url,career_items,sort_order")
        .order("sort_order", { ascending: true });

    if (!error && Array.isArray(data)) {
        for (const profile of data) {
            const card = carousel.querySelector(`[data-id="${CSS.escape(profile.id)}"]`);
            if (!card) continue;

            const image = card.querySelector("img");
            const heading = card.querySelector("h3");
            const role = heading?.querySelector("span");
            const career = card.querySelector(".career");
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
    } else if (error) {
        console.error("구성원 프로필을 불러오지 못했습니다.", error.message);
    }
}
