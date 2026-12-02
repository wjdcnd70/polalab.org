// Publishable (anon) keys are safe to expose in browser code when RLS is enabled.
// Never put a Supabase secret/service-role key in this file.
export const supabaseEnvironments = {
    staging: {
        url: "https://bmedooeruupmkmcidxjq.supabase.co",
        anonKey: "sb_publishable_yBItJylKMMXEn21QhKke2Q_cc-TQbn0"
    },
    production: {
        // 현재 운영 사이트도 같은 연구 활동 DB를 사용합니다.
        url: "https://bmedooeruupmkmcidxjq.supabase.co",
        anonKey: "sb_publishable_yBItJylKMMXEn21QhKke2Q_cc-TQbn0"
    }
};

const productionHosts = new Set([
    "polalab.org",
    "www.polalab.org",
    "polalab-org.pages.dev"
]);

export const selectedSupabaseEnvironment = productionHosts.has(window.location.hostname)
    ? "production"
    : "staging";

export function getSupabaseConfig() {
    const config = supabaseEnvironments[selectedSupabaseEnvironment];
    return config.url && config.anonKey ? config : null;
}
