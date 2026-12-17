// Pure rules of the app: points, redeeming, leaderboard, daily rotation. No browser APIs here.
import { BADGES, CHALLENGE_POOL, DAY, PEOPLE, QUIZ_POOL, ZONES, type Challenge, type QuizQ } from "./seed";
import type { Activity, AppState, Period, Trap, WeatherReading } from "./types";

export const POINTS_PER_KG = 2.5;
export const CO2_PER_KG = 1.8;
export const QUIZ_POINTS = 10;
export const SIGHTING_POINTS = 25;
export const VOLUNTEER_POINTS_PER_HOUR = 10;
export const STICKER_TRAPS = 10;

export const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export function dayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole local days since 1970; changes at local midnight. */
export function dayNumber(d = new Date()): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / DAY);
}

/** Three questions a day; the set repeats only after the whole pool has been used. */
export function dailyQuiz(day = dayNumber()): QuizQ[] {
  const n = QUIZ_POOL.length;
  const out: QuizQ[] = [];
  for (let i = 0; i < 3; i++) {
    const q = QUIZ_POOL[(day * 5 + i * 7) % n];
    if (q) out.push(q);
  }
  return out;
}

/** Six active challenges a day, rotating through the pool. */
export function dailyChallenges(day = dayNumber()): Challenge[] {
  const n = CHALLENGE_POOL.length;
  const out: Challenge[] = [];
  for (let i = 0; i < 6; i++) {
    const c = CHALLENGE_POOL[(day * 5 + i * 2) % n];
    if (c) out.push(c);
  }
  return out;
}

export const pointsForWeight = (kg: number) => Math.round(kg * POINTS_PER_KG);
export const co2ForKg = (kg: number) => Math.round(kg * CO2_PER_KG);

/** Points that can still be spent. Lifetime points (s.points) never go down. */
export const available = (s: AppState) => s.points - s.spent;

export function addPoints(s: AppState, pts: number, text: string, kind: Activity["kind"]): AppState {
  const entry: Activity = { id: uid(), text, pts, date: new Date().toISOString(), kind };
  return { ...s, points: s.points + pts, activity: [entry, ...s.activity].slice(0, 40) };
}

export type RedeemResult = { ok: true; state: AppState; code: string } | { ok: false; error: string };

/** Redeeming spends from the available balance only; lifetime points and rank stay put. */
export function redeem(s: AppState, reward: { name: string; cost: number }): RedeemResult {
  const left = available(s);
  if (left < reward.cost) return { ok: false, error: `You need ${reward.cost - left} more points for this.` };
  const code = `GG-${uid()}-${uid().slice(0, 3)}`;
  const now = new Date().toISOString();
  return {
    ok: true,
    code,
    state: {
      ...s,
      spent: s.spent + reward.cost,
      redemptions: [{ id: uid(), reward: reward.name, cost: reward.cost, code, date: now }, ...s.redemptions],
      activity: [{ id: uid(), text: `Redeemed ${reward.name}`, pts: 0, date: now, kind: "redeem" as const }, ...s.activity].slice(0, 40),
    },
  };
}

export interface Row {
  rank: number;
  name: string;
  kind: string;
  home: string;
  points: number;
  you: boolean;
}

export function leaderboard(s: AppState, period: Period): Row[] {
  // Signed-in accounts: real people only, ranked by the points the server recorded.
  if (s.user && !s.user.demo) {
    const rows = s.board?.[period] ?? [];
    const list = rows.some((r) => r.you) ? rows : [...rows, { name: s.user.name, kind: s.user.role, home: "You", points: s.points, you: true }];
    return [...list].sort((a, b) => b.points - a.points || (a.you ? -1 : b.you ? 1 : a.name.localeCompare(b.name))).map((r, i) => ({ ...r, rank: i + 1 }));
  }
  const mine = period === "monthly" ? s.points : s.points + s.bonus[period];
  const rows: Omit<Row, "rank">[] = PEOPLE.map((p) => ({ name: p.name, kind: p.kind, home: p.home, points: p[period], you: false }));
  if (s.user) rows.push({ name: s.user.name, kind: s.user.role, home: "You", points: mine, you: true });
  rows.sort((a, b) => b.points - a.points || (a.you ? -1 : 1));
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export const myRank = (s: AppState, period: Period = "monthly") =>
  leaderboard(s, period).find((r) => r.you)?.rank ?? 0;

export function userStats(s: AppState) {
  const mine = s.traps.filter((t) => t.mine);
  const weighed = mine.filter((t) => t.weightKg != null);
  const kg = s.base.kg + weighed.reduce((a, t) => a + (t.weightKg ?? 0), 0);
  const hours = s.volunteerLogs.reduce((a, l) => a + l.hours, 0);
  return {
    reported: s.base.traps + mine.length,
    verified: s.base.traps + weighed.length,
    pending: mine.filter((t) => t.weightKg == null).length,
    kg,
    co2: co2ForKg(kg),
    hours,
  };
}

/** Weigh a reported trap at the dock: confirms it, splits points with the crew, may earn the sticker. */
export function weighTrap(s: AppState, trapId: string, kg: number) {
  const pts = pointsForWeight(kg);
  const share = Math.min(80, s.crew.reduce((a, c) => a + c.share, 0));
  const kept = Math.round((pts * (100 - share)) / 100);
  let next: AppState = {
    ...s,
    traps: s.traps.map((t) => (t.id === trapId ? { ...t, status: "Weighed" as const, weightKg: kg, photo: t.photo ?? "hauled" } : t)),
    dock: s.dock.map((d) => (d.trapId === trapId ? { ...d, done: true } : d)),
  };
  const label = share > 0 ? `Trap ${trapId} weighed: ${kg} kg (${pts - kept} pts shared with crew)` : `Trap ${trapId} weighed: ${kg} kg`;
  next = addPoints(next, kept, label, "trap");
  if (userStats(next).verified >= STICKER_TRAPS && next.sticker !== "earned") next = { ...next, sticker: "earned" };
  return { state: next, pts: kept, shared: pts - kept, rank: myRank(next) };
}

export function earnedBadges(s: AppState): Record<(typeof BADGES)[number]["id"], boolean> {
  const st = userStats(s);
  const me = s.user?.name ?? "";
  return {
    first: st.verified >= 1,
    turtle: s.sightings.some((x) => x.by === me && x.species === "turtle"),
    kg100: st.kg >= 100,
    mentor: s.crew.length > 0,
    champ: s.monthWins > 0 || myRank(s) === 1,
    streak: s.streak >= 7,
    ghostfree: s.sticker === "earned",
    helper: st.hours >= 10,
  };
}

/** People with the Public role only ever see the blurred map. */
export const publicView = (s: AppState) => s.user?.role === "public";

/** Blur a position to a ~2 km grid so public viewers cannot read exact fishing spots. */
export function fuzz(lat: number, lng: number): [number, number] {
  const la = 0.018;
  const lo = 0.0197;
  return [+(Math.round(lat / la) * la).toFixed(4), +(Math.round(lng / lo) * lo).toFixed(4)];
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestZone(lat: number, lng: number): string {
  let best: string = ZONES[0].name;
  let d = Infinity;
  for (const z of ZONES) {
    const k = haversineKm([lat, lng], [z.lat, z.lng]);
    if (k < d) {
      d = k;
      best = z.name;
    }
  }
  return best;
}

/** Traps still on the seabed, counted per zone, densest first. */
export function zoneStats(traps: Trap[]) {
  const live = traps.filter((t) => t.status === "Detected" || t.status === "Hauled");
  const map = new Map<string, { zone: string; count: number; lat: number; lng: number }>();
  for (const t of live) {
    const z = map.get(t.zone) ?? { zone: t.zone, count: 0, lat: 0, lng: 0 };
    z.count++;
    z.lat += t.lat;
    z.lng += t.lng;
    map.set(t.zone, z);
  }
  return [...map.values()]
    .map((z) => ({ ...z, lat: z.lat / z.count, lng: z.lng / z.count }))
    .sort((a, b) => b.count - a.count);
}

/** A patrol path from Mirfa port through the densest zones, nearest stop first. */
export function patrolRoute(traps: Trap[]) {
  const start: [number, number] = [24.097, 53.487];
  const stops = zoneStats(traps).slice(0, 4);
  const path: [number, number][] = [start];
  const names: string[] = [];
  const left = [...stops];
  let cur = start;
  let km = 0;
  while (left.length) {
    left.sort((a, b) => haversineKm(cur, [a.lat, a.lng]) - haversineKm(cur, [b.lat, b.lng]));
    const n = left.shift();
    if (!n) break;
    const p: [number, number] = [n.lat, n.lng];
    km += haversineKm(cur, p);
    path.push(p);
    names.push(n.zone);
    cur = p;
  }
  return { path, names, km: Math.round(km) };
}

export function filterByRange(traps: Trap[], range: "week" | "month" | "all", now = Date.now()) {
  if (range === "all") return traps;
  const span = (range === "week" ? 7 : 30) * DAY;
  return traps.filter((t) => now - new Date(t.date).getTime() <= span);
}

/** Demo weather for the day: wind, shamal warning and tide times. */
export function weather(day = dayNumber()) {
  const wind = 8 + ((day * 7) % 17);
  const shamal = wind >= 20;
  const tide = (base: number) => {
    const m = (base + day * 50) % 1440;
    const f = (x: number) => `${String(Math.floor(x / 60) % 24).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
    return { high: f(m), low: f((m + 372) % 1440) };
  };
  return {
    wind,
    shamal,
    safe: wind < 17,
    waves: +(0.3 + wind / 22).toFixed(1),
    temp: 24 + (day % 5),
    mirfa: tide(310),
    dalma: tide(275),
  };
}

export const SAFE_WIND_KT = 17;
export const SHAMAL_WIND_KT = 20;

/** Live readings from the database, in the same shape as the demo weather. Null until a reading exists. */
export function liveWeather(readings: WeatherReading[]) {
  const mirfa = readings.find((r) => r.place === "mirfa");
  const dalma = readings.find((r) => r.place === "dalma");
  const main = mirfa ?? dalma;
  if (!main) return null;
  const wind = Math.round(Math.max(mirfa?.windKt ?? 0, dalma?.windKt ?? 0));
  const tide = (r: WeatherReading | undefined) => ({ high: r?.tideHigh ?? "—", low: r?.tideLow ?? "—" });
  return {
    wind,
    shamal: wind >= SHAMAL_WIND_KT,
    safe: wind < SAFE_WIND_KT,
    waves: +Math.max(mirfa?.waveM ?? 0, dalma?.waveM ?? 0).toFixed(1),
    temp: Math.round(main.tempC ?? 0),
    mirfa: tide(mirfa),
    dalma: tide(dalma),
    updatedAt: main.fetchedAt,
    dir: main.windDir,
  };
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export const compass = (deg: number | null) => (deg == null ? "" : (COMPASS[Math.round(deg / 45) % 8] ?? ""));

export function timeAgo(iso: string, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
