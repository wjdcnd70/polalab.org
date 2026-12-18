// Publishable (anon) keys are safe to expose in browser code when RLS is enabled.
// Never put a Supabase secret/service-role key in this file.
export const supabaseEnvironments = {
    staging: {
        url: "https://bmedooeruupmkmcidxjq.supabase.co",
        anonKey: "sb_publishable_yBItJylKMMXEn21QhKke2Q_cc-TQbn0"
    },
    production: {
        // 브랜치를 운영으로 승격할 때 기존 DB 연결을 유지합니다.
        url: "https://bmedooeruupmkmcidxjq.supabase.co",
        anonKey: "sb_publishable_yBItJylKMMXEn21QhKke2Q_cc-TQbn0"
    }
};

const productionHosts = new Set([
    "polalab.org",
    "www.polalab.org",
    "www.plrikorea.org",
    "polalab-org.pages.dev"
]);

export const selectedSupabaseEnvironment = productionHosts.has(window.location.hostname)
    ? "production"
    : "staging";

export function getSupabaseConfig() {
    const config = supabaseEnvironments[selectedSupabaseEnvironment];
    return config.url && config.anonKey ? config : null;
}
