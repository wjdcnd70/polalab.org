const IDLE_TIMEOUT_MS = 60 * 60 * 1000;
const HEARTBEAT_MS = 15 * 1000;
const STORAGE_KEY = "polalabMemberLastActivityAt";
const startedClients = new WeakSet();

export function startMemberSessionTimeout(supabase) {
    if (!supabase || startedClients.has(supabase)) return;
    startedClients.add(supabase);

    let lastActivityAt = 0;
    let lastStorageWriteAt = 0;
    let signedOutForTimeout = false;

    function readActivityTime() {
        try {
            return Number(localStorage.getItem(STORAGE_KEY)) || 0;
        } catch {
            return lastActivityAt;
        }
    }

    function writeActivityTime(time) {
        lastActivityAt = time;
        try { localStorage.setItem(STORAGE_KEY, String(time)); } catch { /* optional */ }
        lastStorageWriteAt = time;
    }

    async function expireSession() {
        if (signedOutForTimeout) return;
        signedOutForTimeout = true;
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* optional */ }
        await supabase.auth.signOut();
    }

    function recordActivity() {
        if (!lastActivityAt || signedOutForTimeout) return;
        const now = Date.now();
        lastActivityAt = Math.max(lastActivityAt, readActivityTime());
        if (now - lastActivityAt >= IDLE_TIMEOUT_MS) {
            void expireSession();
            return;
        }
        if (now - lastStorageWriteAt >= HEARTBEAT_MS) writeActivityTime(now);
        else lastActivityAt = now;
    }

    function checkTimeout() {
        if (!lastActivityAt || signedOutForTimeout) return;
        lastActivityAt = Math.max(lastActivityAt, readActivityTime());
        if (Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) void expireSession();
    }

    for (const eventName of ["pointerdown", "keydown", "touchstart", "scroll", "click"]) {
        window.addEventListener(eventName, recordActivity, { passive: true });
    }
    window.addEventListener("storage", event => {
        if (event.key === STORAGE_KEY) lastActivityAt = Math.max(lastActivityAt, Number(event.newValue) || 0);
    });
    window.setInterval(checkTimeout, 30 * 1000);

    supabase.auth.onAuthStateChange((event, session) => {
        if (!session?.user) {
            if (event === "SIGNED_OUT") {
                lastActivityAt = 0;
                try { localStorage.removeItem(STORAGE_KEY); } catch { /* optional */ }
            }
            return;
        }

        signedOutForTimeout = false;
        if (event === "SIGNED_IN") {
            writeActivityTime(Date.now());
        } else {
            lastActivityAt = readActivityTime() || Date.now();
            if (!readActivityTime()) writeActivityTime(lastActivityAt);
            checkTimeout();
        }
    });
}
