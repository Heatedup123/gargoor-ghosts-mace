// User actions: each one updates saved state and mirrors to the WhatsApp thread where it should.
import { toast } from "sonner";
import { QUIZ_POINTS, SIGHTING_POINTS, VOLUNTEER_POINTS_PER_HOUR, addPoints, dayKey, myRank, nearestZone, redeem, uid, weighTrap } from "./game";
import type { Challenge, VolunteerActivity } from "./seed";
import { getState, isLive, notifyWhatsApp, setState } from "./store";
import { enqueue } from "./sync";
import type { Species, Trap } from "./types";

export function submitReport(r: { method: Trap["method"]; photo: string | null; lat: number; lng: number; notes: string; aiNote: string | null; anonymous?: boolean }): Trap {
  const s = getState();
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  const live = isLive(s);
  const anonymous = r.anonymous !== false;
  const trap: Trap = {
    id: live ? `GG-${uid().padEnd(6, "0")}` : `GG-${3000 + s.traps.filter((t) => t.mine).length * 7 + Math.floor(Math.random() * 6)}-${uid().slice(0, 2)}`,
    lat: r.lat,
    lng: r.lng,
    zone: nearestZone(r.lat, r.lng),
    finder: anonymous ? "You (name hidden)" : (s.user?.name ?? "You"),
    anonymous,
    date: new Date().toISOString(),
    status: r.method === "hauled" ? "Hauled" : "Detected",
    weightKg: null,
    photo: r.photo,
    method: r.method,
    notes: r.notes,
    mine: true,
    queued: !online,
    aiNote: r.aiNote,
  };
  setState((st) => addPoints({ ...st, traps: [trap, ...st.traps] }, 0, `Reported trap ${trap.id} near ${trap.zone}`, "trap"));
  if (live) enqueue({ t: "report", trap });
  if (online) {
    notifyWhatsApp(`Report *${trap.id}* logged at ${trap.lat}, ${trap.lng}.\nBring the trap to the dock to verify & earn points. Dock hours: 6am–6pm.`);
  }
  return trap;
}

/** Called when the connection returns: sends everything that was queued while offline. */
export function syncQueued() {
  if (isLive(getState())) return; // signed-in accounts send through the outbox in sync.ts
  const queued = getState().traps.filter((t) => t.queued);
  if (!queued.length) return;
  setState((s) => ({ ...s, traps: s.traps.map((t) => (t.queued ? { ...t, queued: false } : t)) }));
  toast.success(`${queued.length} queued report${queued.length > 1 ? "s" : ""} synced`);
  for (const t of queued) notifyWhatsApp(`Report *${t.id}* synced. Bring the trap to the dock to verify & earn points.`);
}

export function requestDock(trapId: string, dock: string, slot: string) {
  setState((s) => ({
    ...s,
    dock: [{ id: uid(), trapId, dock, slot, done: false }, ...s.dock.filter((d) => d.trapId !== trapId)],
    traps: s.traps.map((t) => (t.id === trapId && t.status === "Detected" ? { ...t, status: "Hauled" as const } : t)),
  }));
  enqueue({ t: "hauled", trapId });
  notifyWhatsApp(`Weigh-in booked for *${trapId}* at ${dock}, ${slot}. Show this message to the dock officer.`);
}

export function confirmWeighIn(trapId: string, kg: number) {
  const hadSticker = getState().sticker === "earned";
  const r = weighTrap(getState(), trapId, kg);
  setState(() => r.state);
  enqueue({ t: "weigh", trapId, kg, share: Math.min(80, getState().crew.reduce((a, c) => a + c.share, 0)) });
  toast.success(`Verified: ${kg} kg`, { description: `+${r.pts} points${r.shared ? `, ${r.shared} shared with your crew` : ""}` });
  notifyWhatsApp(`Verified! ${kg}kg. +${r.pts} points added. You're #${r.rank} on the monthly leaderboard.`);
  if (!hadSticker && r.state.sticker === "earned") toast("Ghost-Free Boat sticker earned", { description: "Partner discounts are now unlocked." });
  return r;
}

export function logSighting(x: { species: Species; count: number; lat: number; lng: number; photo: string | null }) {
  const s = getState();
  const id = `S-${uid().padEnd(6, "0")}`;
  const sighting = { id, ...x, date: new Date().toISOString(), by: s.user?.name ?? "You" };
  enqueue({ t: "sighting", sighting, zone: nearestZone(x.lat, x.lng) });
  setState((st) =>
    addPoints(
      { ...st, sightings: [sighting, ...st.sightings] },
      SIGHTING_POINTS,
      `Logged ${x.count} ${x.species}${x.count > 1 ? "s" : ""} near ${nearestZone(x.lat, x.lng)}`,
      "wildlife",
    ),
  );
  notifyWhatsApp(`Sighting saved: ${x.count} ${x.species}. +${SIGHTING_POINTS} points. Thank you for watching over them.`);
}

export function completeQuiz(answers: number[], score: number) {
  const pts = score * QUIZ_POINTS;
  setState((s) => addPoints({ ...s, quiz: { date: dayKey(), answers, score } }, pts, `Daily quiz: ${score} of ${answers.length} correct`, "quiz"));
  if (pts > 0) notifyWhatsApp(`Quiz done: ${score}/${answers.length}. +${pts} points. New questions tomorrow.`);
}

export function completeChallenge(c: Challenge) {
  setState((s) => addPoints({ ...s, challengesDone: { ...s.challengesDone, [c.id]: new Date().toISOString() } }, c.points, c.title, "challenge"));
  enqueue({ t: "challenge", challengeId: c.id });
  toast.success("Challenge complete", { description: `+${c.points} points` });
  notifyWhatsApp(`Challenge complete: ${c.title}. +${c.points} points. You're #${myRank(getState())} this month.`);
}

export function logVolunteer(a: VolunteerActivity, verified: boolean) {
  const pts = a.hours * VOLUNTEER_POINTS_PER_HOUR;
  setState((s) =>
    addPoints(
      { ...s, volunteerLogs: [{ id: uid(), activityId: a.id, title: a.title, hours: a.hours, date: new Date().toISOString(), verified }, ...s.volunteerLogs] },
      pts,
      `Volunteered ${a.hours} h: ${a.title}`,
      "volunteer",
    ),
  );
  enqueue({ t: "volunteer", activityId: a.id, verified });
  toast.success(`${a.hours} volunteering hours logged`, { description: `+${pts} points` });
  notifyWhatsApp(`${a.hours} volunteering hours logged for "${a.title}". +${pts} points.`);
}

export function redeemReward(reward: { name: string; cost: number }) {
  const r = redeem(getState(), reward);
  if (r.ok) {
    setState(() => r.state);
    notifyWhatsApp(`Reward redeemed: ${reward.name}. Your code: ${r.code}`);
  }
  return r;
}
