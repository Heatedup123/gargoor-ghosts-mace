// Client-side app state, persisted in localStorage. Initialised from AppShell after hydration.
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { DEFAULT_AI_SETTINGS, clearCustomApiKey } from "./ai-config";
import { dayKey, uid } from "./game";
import { DAY, seedSightings, seedStories, seedTraps, seedWa } from "./seed";
import type { AppState, Role, Trap, User, WaMsg } from "./types";

const KEY = "gargoor-ghosts-v1";
let state: AppState | null = null;
const listeners = new Set<() => void>();

function fresh(theme: AppState["theme"] = "light", lang: AppState["lang"] = "en"): AppState {
  const now = Date.now();
  return {
    v: 1,
    user: null,
    onboarding: "role",
    easy: true,
    outbox: [],
    board: null,
    liveQuiz: null,
    weather: [],
    draft: null,
    syncedAt: null,
    theme,
    lang,
    ai: { ...DEFAULT_AI_SETTINGS },
    points: 0,
    spent: 0,
    bonus: { quarterly: 0, yearly: 0 },
    base: { traps: 0, kg: 0 },
    streak: 1,
    lastActive: dayKey(),
    traps: seedTraps(now),
    sightings: seedSightings(now),
    activity: [],
    quiz: null,
    challengesDone: {},
    eventsJoined: [],
    redemptions: [],
    crew: [],
    sticker: "none",
    settings: { notifications: true, location: true },
    chat: [],
    wa: [],
    stories: seedStories(now),
    adoptions: [],
    sponsorships: [],
    volunteerJoined: [],
    volunteerLogs: [],
    dock: [],
    monthWins: 0,
  };
}

function persist() {
  if (!state) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full (large photos): drop stored photos from older own reports and retry once.
    try {
      const slim = { ...state, traps: state.traps.map((t, i) => (t.photo?.startsWith("data:") && i > 3 ? { ...t, photo: null } : t)) };
      localStorage.setItem(KEY, JSON.stringify(slim));
    } catch {
      /* keep running in memory */
    }
  }
}

function emit() {
  persist();
  listeners.forEach((l) => l());
}

export function initStore() {
  if (state) return;
  let loaded: AppState | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as AppState;
      if (p && p.v === 1 && Array.isArray(p.traps)) loaded = { ...fresh(), ...p };
    }
  } catch {
    loaded = null;
  }
  state = loaded ?? fresh();
  // Daily streak: +1 if the last visit was yesterday, reset if a day was missed.
  const today = dayKey();
  if (state.user && state.lastActive !== today) {
    const yesterday = dayKey(new Date(Date.now() - DAY));
    state = { ...state, streak: state.lastActive === yesterday ? state.streak + 1 : 1, lastActive: today };
  }
  emit();
}

export const getState = (): AppState => {
  if (!state) throw new Error("Store not ready");
  return state;
};

export function setState(fn: (s: AppState) => AppState) {
  if (!state) return;
  state = fn(state);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Null until the browser has loaded saved state. */
export const useApp = () => useSyncExternalStore(subscribe, () => state, () => null);

/** For screens rendered inside the signed-in shell, where state always exists. */
export function useStore(): AppState {
  const s = useApp();
  if (!s) throw new Error("useStore used outside the app shell");
  return s;
}

const hhmm = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function pushWa(msg: Omit<WaMsg, "time">) {
  setState((s) => ({ ...s, wa: [...s.wa, { ...msg, time: hhmm() }] }));
}

/** Mirrors an in-app event to the WhatsApp thread, and says so when a number is linked. */
export function notifyWhatsApp(text: string) {
  const s = getState();
  pushWa({ from: "bot", text, image: null });
  if (s.user?.whatsapp && s.settings.notifications) {
    toast("WhatsApp notification sent", { description: `To ${s.user.whatsapp}` });
  }
}

export function loginDemo() {
  const now = Date.now();
  const iso = (d: number) => new Date(now - d * DAY).toISOString();
  // The demo fisherman's own reports, so "My reports" and the weigh-in form are never empty.
  const mine = (id: string, days: number, status: Trap["status"], kg: number | null, lat: number, lng: number, zone: string): Trap => ({
    id, lat, lng, zone, finder: "You (name hidden)", anonymous: true, date: iso(days), status, weightKg: kg,
    photo: status === "Detected" ? "sonar" : "hauled", method: status === "Detected" ? "fishfinder" : "hauled", notes: "", mine: true, queued: false, aiNote: null,
  });
  setState((s) => ({
    ...fresh(s.theme, s.lang),
    easy: s.easy,
    weather: s.weather,
    traps: [mine("GG-2093", 0.1, "Detected", null, 24.2143, 53.4312, "Mirfa"), mine("GG-2087", 0.3, "Weighed", 18, 24.1761, 53.5024, "Mirfa"), mine("GG-2071", 5, "Weighed", 14, 24.3312, 53.2241, "Marawah"), ...seedTraps(now)],
    user: { name: "Ahmed Al Marri", role: "fisher", email: "ahmed.almarri@gmail.com", phone: "+971 50 412 7788", whatsapp: "+971 50 412 7788", license: "EAD-F-20418", demo: true },
    onboarding: "done",
    points: 1250,
    bonus: { quarterly: 1900, yearly: 8200 },
    base: { traps: 7, kg: 47 },
    streak: 7,
    wa: seedWa(),
    activity: [
      { id: uid(), text: "Reported trap GG-2093 near Mirfa", pts: 0, date: iso(0.1), kind: "trap" },
      { id: uid(), text: "Trap GG-2087 weighed: 18 kg", pts: 45, date: iso(0.3), kind: "trap" },
      { id: uid(), text: "Daily quiz: 3 of 3 correct", pts: 30, date: iso(1), kind: "quiz" },
      { id: uid(), text: "Beach cleanup at Mirfa", pts: 50, date: iso(2), kind: "challenge" },
      { id: uid(), text: "Logged 3 dugongs near Marawah", pts: 25, date: iso(3), kind: "wildlife" },
      { id: uid(), text: "Trap GG-2071 weighed: 14 kg", pts: 35, date: iso(5), kind: "trap" },
    ],
    volunteerLogs: [{ id: uid(), activityId: "v-beach", title: "Shoreline cleanup crew", hours: 3, date: iso(9), verified: true }],
  }));
}

/** A real account signed in on this device. Shared data arrives with the first sync. */
export function loginLive(u: { uid: string; name: string; email: string | null }) {
  setState((s) => ({
    ...fresh(s.theme, s.lang),
    easy: s.easy,
    weather: s.weather,
    traps: [],
    sightings: [],
    user: { name: u.name, role: "fisher", email: u.email, phone: null, whatsapp: null, license: "", demo: false, uid: u.uid },
    onboarding: "sync",
  }));
}

export const isLive = (s: AppState | null): boolean => !!s?.user && !s.user.demo && !!s.user.uid;

export const LICENCE_RE = /^[A-Z0-9-]{5,16}$/;

/** Fishermen give their licence number before they start; everyone else goes straight in. */
export function setRole(role: Role) {
  setState((s) => (s.user ? { ...s, user: { ...s.user, role }, onboarding: role === "fisher" && !s.user.license ? "license" : "done" } : s));
}

export function updateUser(patch: Partial<User>) {
  setState((s) => (s.user ? { ...s, user: { ...s.user, ...patch } } : s));
}

export function logout() {
  clearCustomApiKey();
  setState((s) => ({ ...fresh(s.theme, s.lang), easy: s.easy, weather: s.weather }));
}
