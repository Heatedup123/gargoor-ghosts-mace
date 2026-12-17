import { beforeEach, describe, expect, it } from "vitest";
import { fuzz, leaderboard, publicView } from "@/lib/game";
import { applyLang } from "@/lib/i18n";
import { LICENCE_RE, getState, initStore, loginDemo, loginLive, logout, setRole, setState } from "@/lib/store";

beforeEach(() => {
  localStorage.clear();
  initStore();
  logout();
  applyLang("en");
  document.body.innerHTML = "";
});

describe("demo and settings", () => {
  it("simple-view demo has sample reports, activity and leaderboard entries", () => {
    setState((s) => ({ ...s, easy: true }));
    loginDemo();
    const s = getState();

    expect(s.easy).toBe(true);
    expect(s.user?.demo).toBe(true);
    expect(s.traps.some((t) => t.mine)).toBe(true);
    expect(s.activity.length).toBeGreaterThan(0);
    expect(leaderboard(s, "monthly").length).toBeGreaterThan(1);
  });

  it("Arabic changes the document direction and restores English cleanly", () => {
    document.body.innerHTML = "<p>Dark mode</p>";
    applyLang("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.body.textContent).toBe("الوضع الداكن");
    applyLang("en");
    expect(document.documentElement.dir).toBe("ltr");
    expect(document.body.textContent).toBe("Dark mode");
  });
});

describe("account privacy and licence rules", () => {
  it("public accounts always use the public view", () => {
    loginDemo();
    setState((s) => ({ ...s, user: s.user ? { ...s.user, role: "public" } : null }));
    expect(publicView(getState())).toBe(true);
  });

  it("fuzzing moves an exact report position to the public grid", () => {
    const [lat, lng] = fuzz(24.2143, 53.4312);
    expect([lat, lng]).not.toEqual([24.2143, 53.4312]);
    expect(fuzz(lat, lng)).toEqual([lat, lng]);
  });

  it("accepts a normal EAD licence and rejects missing or malformed values", () => {
    expect(LICENCE_RE.test("EAD-F-20418")).toBe(true);
    expect(LICENCE_RE.test("")).toBe(false);
    expect(LICENCE_RE.test("bad licence!")).toBe(false);
  });

  it("asks a new fisherman for a licence before opening the app", () => {
    loginLive({ uid: "test-fisher", name: "Test Fisher", email: "fisher@example.com" });
    setRole("fisher");
    expect(getState().onboarding).toBe("license");
  });

  it("lets a new public account finish role selection without a licence", () => {
    loginLive({ uid: "test-public", name: "Test Public", email: "public@example.com" });
    setRole("public");
    expect(getState().onboarding).toBe("done");
    expect(publicView(getState())).toBe(true);
  });
});
