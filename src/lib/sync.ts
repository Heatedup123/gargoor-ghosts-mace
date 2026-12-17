// Keeps this device and the shared database in step.
// Every action is saved on the phone first (the outbox), sent when there is signal, then the shared data is pulled back.
import type { User as AuthUser } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { dayKey } from "./game";
import { getState, isLive, loginLive, logout, setState } from "./store";
import type { Activity, AppState, BoardRow, LiveQuizQ, Op, Period, Role, Sighting, Trap, VolunteerLog } from "./types";
import { getWeather } from "./weather.functions";

type NewOp = Op extends infer O ? (O extends Op ? Omit<O, "id"> : never) : never;

interface SyncPayload {
  profile: { name: string; role: Role; home: string; onboarded: boolean; license: string | null } | null;
  points: number;
  spent: number;
  activity: Activity[];
  quiz: { title: string | null; questions: LiveQuizQ[]; attempt: { answers: number[]; score: number } | null };
  challenges_done: Record<string, string>;
  volunteer_logs: VolunteerLog[];
  redemptions: AppState["redemptions"];
  traps: (Omit<Trap, "photo" | "queued"> & { hasPhoto: boolean; anonymous: boolean })[];
  sightings: (Omit<Sighting, "photo"> & { mine: boolean })[];
  board: Record<Period, BoardRow[]>;
}

const online = () => typeof navigator === "undefined" || navigator.onLine;
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** Saves a change on the phone and tries to send it straight away. */
export function enqueue(op: NewOp) {
  if (!isLive(getState())) return;
  setState((s) => ({ ...s, outbox: [...s.outbox, { ...op, id: newId() } as Op] }));
  void syncNow();
}

async function send(op: Op) {
  switch (op.t) {
    case "report": {
      const t = op.trap;
      return supabase.rpc("report_trap", {
        p_id: t.id, p_lat: t.lat, p_lng: t.lng, p_zone: t.zone, p_method: t.method,
        p_photo: t.photo?.startsWith("data:") ? t.photo : "", p_notes: t.notes, p_ai_note: t.aiNote ?? "",
        p_anonymous: t.anonymous !== false, p_created_at: t.date,
      });
    }
    case "sighting": {
      const x = op.sighting;
      return supabase.rpc("log_sighting", {
        p_id: x.id, p_species: x.species, p_count: x.count, p_lat: x.lat, p_lng: x.lng,
        p_photo: x.photo?.startsWith("data:") ? x.photo : "", p_zone: op.zone, p_created_at: x.date,
      });
    }
    case "hauled":
      return supabase.rpc("mark_trap_hauled", { p_id: op.trapId });
    case "weigh":
      return supabase.rpc("weigh_trap", { p_id: op.trapId, p_kg: op.kg, p_share: op.share });
    case "challenge":
      return supabase.rpc("complete_challenge", { p_id: op.challengeId });
    case "volunteer":
      return supabase.rpc("log_volunteer", { p_id: op.activityId, p_verified: op.verified });
    case "profile":
      return supabase.rpc("update_my_profile", { p_name: op.name, p_role: op.role, ...(op.license ? { p_license: op.license } : {}) });
  }
}

/** Errors the server will repeat however often we retry (bad input, rule broken). Anything else is "try again later". */
const permanent = (code: string | undefined) => !!code && /^(P0|22|23|42)/.test(code);

async function flush(): Promise<boolean> {
  let sent = 0;
  for (;;) {
    const op = getState().outbox[0];
    if (!op) break;
    if (!online()) return false;
    let error: { code?: string; message: string } | null;
    try {
      error = (await send(op)).error;
    } catch (e) {
      error = { message: e instanceof Error ? e.message : "Network error" };
    }
    if (error && !permanent(error.code)) return false;
    if (error) toast.error("One saved item could not be sent", { description: error.message });
    else if (op.t === "report" || op.t === "sighting") sent++;
    setState((s) => ({
      ...s,
      outbox: s.outbox.filter((o) => o.id !== op.id),
      traps: op.t === "report" ? s.traps.map((t) => (t.id === op.trap.id ? { ...t, queued: false } : t)) : s.traps,
    }));
  }
  if (sent && wasOffline) toast.success(`${sent} saved report${sent > 1 ? "s" : ""} sent`);
  wasOffline = false;
  return true;
}

async function pull() {
  const uid = getState().user?.uid;
  if (!uid) return;
  const { data, error } = await supabase.rpc("app_sync");
  if (error || !data) {
    setState((s) => (s.onboarding === "sync" ? { ...s, onboarding: "role" } : s));
    return;
  }
  const d = data as unknown as SyncPayload;
  setState((s) => {
    if (!s.user || s.user.uid !== uid) return s;
    const waiting = new Set(s.outbox.flatMap((o) => (o.t === "report" ? [o.trap.id] : [])));
    const kept = new Map(s.traps.flatMap((t) => (t.photo?.startsWith("data:") ? [[t.id, t.photo] as const] : [])));
    const server: Trap[] = d.traps.map(({ hasPhoto, ...t }) => ({
      ...t,
      finder: t.mine && t.anonymous ? "You (name hidden)" : t.finder,
      weightKg: t.weightKg == null ? null : Number(t.weightKg),
      photo: kept.get(t.id) ?? (hasPhoto ? "remote" : null),
      queued: false,
    }));
    const ids = new Set(server.map((t) => t.id));
    return {
      ...s,
      user: d.profile ? { ...s.user, name: d.profile.name, role: d.profile.role, license: d.profile.license ?? s.user.license } : s.user,
      // The backend decides whether onboarding really finished; a failed profile save must not unlock the app.
      onboarding: !d.profile?.onboarded ? "role" : d.profile.role === "fisher" && !d.profile.license ? "license" : s.onboarding === "sync" ? "done" : s.onboarding,
      points: d.points,
      spent: d.spent,
      activity: d.activity,
      traps: [...s.traps.filter((t) => waiting.has(t.id) && !ids.has(t.id)), ...server],
      sightings: d.sightings.map((x) => ({ ...x, photo: null })),
      quiz: d.quiz.attempt ? { date: dayKey(), answers: d.quiz.attempt.answers, score: d.quiz.attempt.score } : null,
      liveQuiz: { title: d.quiz.title ?? "Today's quiz", questions: d.quiz.questions },
      challengesDone: d.challenges_done,
      volunteerLogs: d.volunteer_logs,
      redemptions: d.redemptions,
      board: d.board,
      syncedAt: new Date().toISOString(),
    };
  });
}

let running: Promise<void> | null = null;
let again = false;
let wasOffline = false;

/** Send what is waiting, then fetch what everyone else has added. Safe to call any time. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        if (!isLive(getState()) || !online()) {
          wasOffline = wasOffline || !online();
          return;
        }
        if (await flush()) await pull();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

export async function loadWeather() {
  if (!online()) return;
  try {
    const { readings } = await getWeather();
    if (readings.length) setState((s) => ({ ...s, weather: readings }));
  } catch {
    /* keep the last readings */
  }
}

function onAuth(event: string, user: AuthUser | null) {
  const s = getState();
  if (user) {
    if (!s.user || s.user.demo || s.user.uid !== user.id) {
      const meta = user.user_metadata as Record<string, unknown>;
      const name = [meta["full_name"], meta["name"]].find((v): v is string => typeof v === "string" && v.trim().length > 1);
      loginLive({ uid: user.id, name: name?.trim() ?? user.email?.split("@")[0] ?? "Fisher", email: user.email ?? null });
    }
    void syncNow();
    void loadWeather();
  } else if (isLive(s) && (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && online()))) {
    logout();
  }
}

/** Wires sign-in, reconnects and a regular refresh. Call once after the store is ready. */
export function startSync(): () => void {
  // The handler defers its work: calling the auth client inside its own callback can deadlock it.
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === "TOKEN_REFRESHED") return;
    setTimeout(() => onAuth(event, session?.user ?? null), 0);
  });
  const wake = () => {
    if (document.visibilityState === "visible") void syncNow();
  };
  const offline = () => {
    wasOffline = true;
  };
  let ticks = 0;
  const timer = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    void syncNow();
    if (++ticks % 20 === 0) void loadWeather();
  }, 30_000);
  window.addEventListener("online", wake);
  window.addEventListener("offline", offline);
  document.addEventListener("visibilitychange", wake);
  void loadWeather();
  return () => {
    data.subscription.unsubscribe();
    clearInterval(timer);
    window.removeEventListener("online", wake);
    window.removeEventListener("offline", offline);
    document.removeEventListener("visibilitychange", wake);
  };
}

/** Today's quiz is scored on the server, so it needs signal. */
export async function submitQuizLive(answers: number[]): Promise<{ ok: true; score: number } | { ok: false; error: string }> {
  if (!online()) return { ok: false, error: "The quiz needs signal. Try again when you're back on shore." };
  const { data, error } = await supabase.rpc("submit_quiz", { p_answers: answers });
  if (error) return { ok: false, error: permanent(error.code) ? error.message : "Could not reach the server. Try again." };
  await syncNow();
  return { ok: true, score: Number((data as { score?: number } | null)?.score ?? 0) };
}

export async function redeemRewardLive(rewardId: string): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  if (!online()) return { ok: false, error: "Redeeming needs signal. Try again when you're back on shore." };
  if (getState().outbox.length) await syncNow();
  const { data, error } = await supabase.rpc("redeem_reward", { p_reward: rewardId });
  if (error) return { ok: false, error: permanent(error.code) ? error.message : "Could not reach the server. Try again." };
  const r = data as { ok?: boolean; code?: string; error?: string } | null;
  if (!r?.ok || !r.code) return { ok: false, error: r?.error ?? "That reward could not be redeemed." };
  await syncNow();
  return { ok: true, code: r.code };
}

/** Photos of other people's reports are fetched only when a report is opened. */
export async function fetchTrapPhoto(id: string): Promise<string | null> {
  const { data } = await supabase.rpc("trap_photo", { p_id: id });
  return typeof data === "string" && data.startsWith("data:image/") ? data : null;
}

export async function signOutEverywhere() {
  const s = getState();
  if (isLive(s)) await supabase.auth.signOut();
  logout();
}
