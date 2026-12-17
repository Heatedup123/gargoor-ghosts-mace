import { describe, expect, it } from "vitest";
import { addPoints, available, dailyChallenges, dailyQuiz, leaderboard, liveWeather, myRank, pointsForWeight, redeem, weighTrap } from "@/lib/game";
import { nextTides } from "@/lib/weather.server";
import type { AppState } from "@/lib/types";

const base = (over: Partial<AppState> = {}): AppState => ({
  v: 1,
  user: { name: "Ahmed Al Marri", role: "fisher", email: null, phone: null, whatsapp: null, license: "", demo: true },
  onboarding: "done",
  easy: true, outbox: [], board: null, liveQuiz: null, weather: [], draft: null, syncedAt: null,
  theme: "light",
  lang: "en",
  ai: { provider: "builtin", model: "" },
  points: 1250,
  spent: 0,
  bonus: { quarterly: 0, yearly: 0 },
  base: { traps: 9, kg: 79 },
  streak: 7,
  lastActive: "2026-12-13",
  traps: [{ id: "T1", lat: 24.2, lng: 53.4, zone: "Mirfa", finder: "Ahmed Al Marri", date: new Date().toISOString(), status: "Detected", weightKg: null, photo: null, method: "manual", notes: "", mine: true, queued: false, aiNote: null }],
  sightings: [], activity: [], quiz: null, challengesDone: {}, eventsJoined: [], redemptions: [], crew: [], sticker: "none",
  settings: { notifications: true, location: true }, chat: [], wa: [], stories: [], adoptions: [], sponsorships: [],
  volunteerJoined: [], volunteerLogs: [], dock: [], monthWins: 0,
  ...over,
});

describe("points rules", () => {
  it("an 18 kg trap is worth 45 points", () => {
    expect(pointsForWeight(18)).toBe(45);
  });

  it("the demo user with 1,250 points is #4 this month", () => {
    expect(myRank(base())).toBe(4);
  });

  it("redeeming keeps lifetime points and leaderboard rank, and only lowers the spendable balance", () => {
    const s = base();
    const r = redeem(s, { name: "Fuel Voucher", cost: 500 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.points).toBe(1250);
    expect(available(r.state)).toBe(750);
    expect(myRank(r.state)).toBe(myRank(s));
    expect(leaderboard(r.state, "monthly").find((x) => x.you)?.points).toBe(1250);
  });

  it("refuses a reward that costs more than the spendable balance", () => {
    const r = redeem(base({ spent: 1000 }), { name: "Fuel Voucher", cost: 500 });
    expect(r.ok).toBe(false);
  });

  it("new points move the user up the leaderboard straight away", () => {
    expect(myRank(addPoints(base(), 200, "test", "challenge"))).toBe(3);
  });

  it("a weigh-in splits trap points with the crew and earns the sticker at 10 verified traps", () => {
    const r = weighTrap(base({ crew: [{ id: "c", contact: "a@b.ae", share: 20 }] }), "T1", 18);
    expect(r.pts).toBe(36);
    expect(r.shared).toBe(9);
    expect(r.state.points).toBe(1286);
    expect(r.state.sticker).toBe("earned");
  });
});

describe("real leaderboard for signed-in accounts", () => {
  const liveUser = { name: "Sara", role: "fisher" as const, email: "s@x.ae", phone: null, whatsapp: null, license: "", demo: false, uid: "u1" };

  it("ranks only the real accounts the server sent, never the sample names", () => {
    const rows = leaderboard(base({ user: liveUser, points: 40, board: {
      monthly: [{ name: "Omar", kind: "fisher", home: "Mirfa", points: 90, you: false }, { name: "Sara", kind: "fisher", home: "Dalma", points: 40, you: true }],
      quarterly: [], yearly: [],
    } }), "monthly");
    expect(rows.map((r) => r.name)).toEqual(["Omar", "Sara"]);
    expect(rows.find((r) => r.you)?.rank).toBe(2);
  });

  it("shows the signed-in user alone before the first sync", () => {
    const rows = leaderboard(base({ user: liveUser, points: 0, board: null }), "monthly");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.you).toBe(true);
  });
});

describe("live weather", () => {
  const reading = (place: string, windKt: number) => ({ place, fetchedAt: new Date().toISOString(), windKt, gustKt: null, windDir: 315, waveM: 0.4, tempC: 27, seaTempC: 24, tideHigh: "07:00", tideLow: "13:00" });

  it("is safe to haul under 17 knots and warns of shamal from 20 knots", () => {
    expect(liveWeather([reading("mirfa", 12)])?.safe).toBe(true);
    expect(liveWeather([reading("mirfa", 17.2)])?.safe).toBe(false);
    expect(liveWeather([reading("mirfa", 12), reading("dalma", 21)])?.shamal).toBe(true);
  });

  it("has nothing to show until a reading exists", () => {
    expect(liveWeather([])).toBeNull();
  });
});

describe("tide times", () => {
  it("picks the next high and low water after now", () => {
    const times = ["2026-12-17T10:00", "2026-12-17T11:00", "2026-12-17T12:00", "2026-12-17T13:00", "2026-12-17T14:00", "2026-12-17T15:00", "2026-12-17T16:00"];
    const levels = [0.1, 0.5, 0.3, -0.2, -0.4, -0.1, 0.2];
    expect(nextTides(times, levels, "2026-12-17T10:30")).toEqual({ high: "11:00", low: "14:00" });
    expect(nextTides(times, levels, "2026-12-17T11:30")).toEqual({ high: null, low: "14:00" });
  });
});

describe("daily rotation", () => {
  it("gives three different questions each day and a different set the next day", () => {
    const a = dailyQuiz(20800).map((q) => q.q);
    const b = dailyQuiz(20801).map((q) => q.q);
    expect(new Set(a).size).toBe(3);
    expect(a).not.toEqual(b);
  });

  it("gives six distinct challenges and changes them the next day", () => {
    const a = dailyChallenges(20800).map((c) => c.id);
    const b = dailyChallenges(20801).map((c) => c.id);
    expect(new Set(a).size).toBe(6);
    expect(a).not.toEqual(b);
  });
});
