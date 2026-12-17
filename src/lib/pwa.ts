// The only place the offline worker is registered. It never runs in development or in Lovable previews,
// where a cached copy would hide new changes.
const SW = "/sw.js";
const PAGES = ["/", "/map", "/challenges", "/profile", "/volunteer"];

function refused(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  const host = window.location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  const lovableHost = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((d) => host.endsWith(d));
  if (lovableHost && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
  if (lovableHost && /^project--.+-dev$/.test(label)) return true;
  if (host === "lovableproject.com" || host.endsWith(".lovableproject.com")) return true;
  if (host === "lovableproject-dev.com" || host.endsWith(".lovableproject-dev.com")) return true;
  if (host === "beta.lovable.dev" || host.endsWith(".beta.lovable.dev")) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterApp() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === SW)).map((r) => r.unregister()));
}

export async function setupOffline() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    if (refused()) {
      await unregisterApp();
      return;
    }
    const reg = await navigator.serviceWorker.register(SW);
    await navigator.serviceWorker.ready;
    // Keep a copy of the main screens so the app opens with no signal.
    const cache = await caches.open(`workbox-runtime-${reg.scope}`);
    for (const path of new Set([window.location.pathname, ...PAGES])) {
      if (await cache.match(path)) continue;
      await cache.add(path).catch(() => undefined);
    }
  } catch {
    /* offline support is a bonus; the app works without it */
  }
}
