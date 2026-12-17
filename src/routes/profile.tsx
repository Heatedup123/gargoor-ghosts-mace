import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, BadgePercent, BookOpen, Bot, Building2, Check, ChevronRight, Gift, HandHeart, HeartHandshake, Lock, LogOut, Mail, MessageCircle, Phone, Recycle, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/app/BottomSheet";
import { Field, SectionTitle, SuccessBurst, bigBtn, inputCls } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { redeemReward } from "@/lib/actions";
import { STICKER_TRAPS, available, earnedBadges, myRank, uid, userStats } from "@/lib/game";
import { BADGES, REWARDS } from "@/lib/seed";
import { LICENCE_RE, isLive, setState, updateUser, useStore } from "@/lib/store";
import { enqueue, redeemRewardLive, signOutEverywhere } from "@/lib/sync";
import type { Role } from "@/lib/types";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your profile — Gargoor Ghosts" },
      { name: "description", content: "Your badges, points, crew, rewards and linked accounts on Gargoor Ghosts." },
      { property: "og:title", content: "Your profile — Gargoor Ghosts" },
      { property: "og:description", content: "Your badges, points, crew, rewards and linked accounts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

type LinkKind = "email" | "phone" | "whatsapp";

function ProfilePage() {
  const s = useStore();
  const u = s.user;
  const st = userStats(s);
  const badges = earnedBadges(s);
  const [license, setLicense] = useState(u?.license ?? "");
  const [licErr, setLicErr] = useState("");
  const [linking, setLinking] = useState<LinkKind | null>(null);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [contact, setContact] = useState("");
  const [share, setShare] = useState("20");
  const [crewErr, setCrewErr] = useState("");
  if (!u) return null;
  const totalShare = s.crew.reduce((a, c) => a + c.share, 0);

  function saveLicense() {
    const v = license.trim().toUpperCase();
    if (!LICENCE_RE.test(v)) return setLicErr("Use 5 to 16 letters, numbers or dashes, like EAD-F-20418.");
    setLicErr("");
    setLicense(v);
    updateUser({ license: v });
    if (u) enqueue({ t: "profile", name: u.name, role: u.role, license: v });
    toast.success("Licence number saved");
  }

  function addCrew() {
    const v = contact.trim();
    const isMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    const isPhone = /^(\+971|0)?5\d{8}$/.test(v.replace(/[\s-]/g, ""));
    if (!isMail && !isPhone) return setCrewErr("Enter an email address or a UAE mobile number.");
    if (s.crew.some((c) => c.contact.toLowerCase() === v.toLowerCase())) return setCrewErr("That person is already in your crew.");
    if (totalShare + Number(share) > 80) return setCrewErr("Crew shares can add up to 80% at most.");
    setCrewErr("");
    setState((x) => ({ ...x, crew: [...x.crew, { id: uid(), contact: v, share: Number(share) }] }));
    setContact("");
    toast.success("Invite sent", { description: `${v} gets ${share}% of trap points.` });
  }

  function sticker() {
    if (st.verified >= STICKER_TRAPS) {
      setState((x) => ({ ...x, sticker: "earned" }));
      toast.success("Sticker approved. Collect it at your dock office.");
    } else {
      setState((x) => ({ ...x, sticker: "requested" }));
      toast("Request received", { description: `You need ${STICKER_TRAPS - st.verified} more verified trap${STICKER_TRAPS - st.verified > 1 ? "s" : ""} to qualify.` });
    }
  }

  const links = [
    { to: "/ai-settings", label: "AI model & API key", text: s.ai.provider === "builtin" ? "Built-in AI (default)" : `Custom AI: ${s.ai.model}`, icon: Bot, show: true },
    { to: "/volunteer", label: "Volunteering", text: `${st.hours} hours logged`, icon: HandHeart, show: true },
    { to: "/stories", label: "Community Stories", text: "Before and after photos", icon: BookOpen, show: true },
    { to: "/whatsapp", label: "WhatsApp Bot Preview", text: "See how reporting by chat works", icon: MessageCircle, show: true },
    { to: "/adopt", label: "Adopt a Trap", text: "For companies: AED 250 or 500, with certificate", icon: Building2, show: true },
    { to: "/sponsor", label: "Sponsor a Fisherman", text: "Fund a recovery trip", icon: HeartHandshake, show: u.role !== "fisher" },
    { to: "/amnesty", label: "Amnesty Bins", text: "Hand in old traps, no questions asked", icon: Recycle, show: true },
    { to: "/discounts", label: "Eco-Business Discounts", text: s.sticker === "earned" ? "Unlocked for you" : "Unlock with the Ghost-Free sticker", icon: BadgePercent, show: true },
  ] as const;

  const accounts: { kind: LinkKind; label: string; value: string | null; icon: typeof Mail }[] = [
    { kind: "email", label: isLive(s) ? "Email" : "Gmail", value: u.email, icon: Mail },
    { kind: "phone", label: "Phone", value: u.phone, icon: Phone },
    { kind: "whatsapp", label: "WhatsApp", value: u.whatsapp, icon: MessageCircle },
  ];

  return (
    <div className="space-y-6 px-4 pt-4">
      <section className="card-soft p-5">
        <div className="flex items-center gap-4">
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-sea-gradient font-display text-2xl font-semibold text-deep-foreground">{u.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold">{u.name}</h1>
            <p className="text-sm text-muted-foreground">Rank #{myRank(s)} this month{u.demo ? " · Demo mode" : ""}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="Role">
            <select className={inputCls} value={u.role} onChange={(e) => { const role = e.target.value as Role; if (role === "fisher" && !u.license) return setLicErr("Enter your licence number first to switch to Fisher."); setLicErr(""); updateUser({ role }); enqueue({ t: "profile", name: u.name, role }); toast.success("Role updated"); }}>
              <option value="fisher">Fisher</option><option value="student">Student</option><option value="company">Company</option><option value="public">Public</option>
            </select>
          </Field>
          <Field label="EAD licence no.">
            <input className={`${inputCls} uppercase`} dir="ltr" value={license} onChange={(e) => setLicense(e.target.value)} onBlur={() => license !== u.license && license && saveLicense()} placeholder="EAD-F-00000" />
          </Field>
        </div>
        {licErr ? <p role="alert" className="mt-1.5 text-[13px] font-medium text-destructive">{licErr}</p> : null}
        {license.trim().toUpperCase() !== u.license ? <Button size="sm" variant="secondary" className="mt-3 h-9 rounded-full" onClick={saveLicense}>Save licence</Button> : null}
      </section>

      <section>
        <SectionTitle>Badges</SectionTitle>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {BADGES.map((b) => {
            const on = badges[b.id];
            return (
              <div key={b.id} className={`w-24 shrink-0 rounded-3xl border p-3 text-center ${on ? "border-sand bg-sand/25" : "bg-card opacity-70"}`} title={b.hint}>
                <span className={`mx-auto grid size-12 place-items-center rounded-full ${on ? "bg-sand text-sand-foreground" : "bg-secondary text-muted-foreground"}`}>{on ? <Award className="size-6" /> : <Lock className="size-5" />}</span>
                <p className="mt-2 text-xs leading-tight font-semibold">{b.name}</p>
                <p className="mt-1 text-[10px] leading-tight text-muted-foreground">{on ? "Earned" : b.hint}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle>Your numbers</SectionTitle>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            [st.reported, "traps reported"],
            [`${st.kg} kg`, "hauled"],
            [s.points.toLocaleString(), "points earned"],
            [`${st.co2} kg`, "CO₂e saved"],
            [s.streak, "day streak"],
            [st.hours, "volunteer hours"],
          ].map(([v, l]) => (
            <div key={String(l)} className="card-soft px-2 py-3.5 text-center">
              <div className="font-display text-xl font-semibold tabular-nums">{v}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{l}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[1.5rem] bg-sea-gradient p-5 text-deep-foreground">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm opacity-85">Ready to redeem</p>
            <p className="font-display text-4xl font-semibold tabular-nums" data-testid="available">{available(s).toLocaleString()}</p>
          </div>
          <p className="text-end text-xs opacity-85">Lifetime {s.points.toLocaleString()} pts<br />Spent {s.spent.toLocaleString()} pts</p>
        </div>
        <Button className={`${bigBtn} mt-4 bg-sand text-sand-foreground hover:bg-sand/90`} onClick={() => setRedeemOpen(true)}><Gift /> Redeem Points</Button>
        <p className="mt-2.5 text-center text-xs opacity-85">Redeeming never lowers your leaderboard score.</p>
      </section>

      <section>
        <SectionTitle>Linked accounts</SectionTitle>
        <div className="card-soft divide-y">
          {accounts.map((a) => (
            <div key={a.kind} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
              <span className={`grid size-10 place-items-center rounded-full ${a.kind === "whatsapp" && a.value ? "bg-whatsapp/15 text-whatsapp" : "bg-secondary"}`}><a.icon className="size-[18px]" /></span>
              <div className="min-w-0"><p className="text-sm font-semibold">{a.label}</p><p className="truncate text-xs text-muted-foreground">{a.value ?? "Not linked yet"}</p></div>
              {a.value ? (
                <span className="flex items-center gap-1 rounded-full bg-palm-soft px-2.5 py-1 text-xs font-bold text-palm"><Check className="size-3.5" /> {a.kind === "whatsapp" ? "WhatsApp Linked" : "Linked"}</span>
              ) : (
                <Button size="sm" className="h-8 rounded-full" onClick={() => setLinking(a.kind)}>Link {a.label}</Button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>My Crew</SectionTitle>
        <div className="card-soft p-4">
          <p className="text-sm text-muted-foreground">Invite crew by phone or email. Their share of trap points is split automatically at each weigh-in. You keep <b className="text-foreground">{100 - totalShare}%</b>.</p>
          {s.crew.length ? (
            <ul className="mt-3 divide-y rounded-2xl border">
              {s.crew.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.contact}</span>
                  <span className="text-sm font-bold text-sea">{c.share}%</span>
                  <button type="button" aria-label={`Remove ${c.contact}`} onClick={() => { setState((x) => ({ ...x, crew: x.crew.filter((k) => k.id !== c.id) })); toast("Removed from crew"); }} className="grid size-8 place-items-center rounded-full bg-secondary"><Trash2 className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          ) : null}
          <form className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2" noValidate onSubmit={(e) => { e.preventDefault(); addCrew(); }}>
            <input aria-label="Crew member phone or email" className={`${inputCls} h-11`} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Phone or email" />
            <select aria-label="Share of points" className={`${inputCls} h-11 w-24 px-3`} value={share} onChange={(e) => setShare(e.target.value)}>
              {[10, 20, 30, 40, 50].map((n) => <option key={n} value={n}>{n}%</option>)}
            </select>
            <Button type="submit" variant="secondary" className="col-span-2 h-11 rounded-full"><UserPlus /> Invite to crew</Button>
          </form>
          {crewErr ? <p role="alert" className="mt-2 text-[13px] font-medium text-destructive">{crewErr}</p> : null}
        </div>
      </section>

      <section className="card-soft flex items-center gap-4 p-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-full ${s.sticker === "earned" ? "bg-palm text-primary-foreground" : "bg-secondary text-muted-foreground"}`}><ShieldCheck className="size-7" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Ghost-Free Boat Sticker</p>
          <p className="text-sm text-muted-foreground">
            {s.sticker === "earned" ? "Earned. Show it for partner discounts." : s.sticker === "requested" ? `Requested. ${st.verified}/${STICKER_TRAPS} verified traps so far.` : `${st.verified}/${STICKER_TRAPS} verified traps.`}
          </p>
          {s.sticker === "earned" ? (
            <Link to="/discounts" className="mt-2 inline-block text-sm font-semibold text-sea">See my discounts</Link>
          ) : (
            <Button size="sm" className="mt-2 h-9 rounded-full" onClick={sticker}>{s.sticker === "requested" ? "Check again" : "Request sticker"}</Button>
          )}
        </div>
      </section>

      {u.role !== "fisher" ? (
        <Link to="/sponsor" className="flex items-center gap-4 rounded-[1.5rem] bg-coral p-4 text-coral-foreground">
          <HeartHandshake className="size-8 shrink-0" />
          <span className="min-w-0 flex-1"><span className="block font-semibold">Sponsor a Fisherman</span><span className="block text-sm opacity-90">AED 100 covers fuel for one recovery trip.</span></span>
          <ChevronRight className="size-5" />
        </Link>
      ) : null}

      <section>
        <SectionTitle>More</SectionTitle>
        <div className="card-soft divide-y">
          {links.filter((l) => l.show).map((l) => (
            <Link key={l.to} to={l.to} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
              <span className="grid size-10 place-items-center rounded-full bg-sea-soft text-sea"><l.icon className="size-[18px]" /></span>
              <span className="min-w-0"><span className="block text-sm font-semibold">{l.label}</span><span className="block truncate text-xs text-muted-foreground">{l.text}</span></span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>Settings</SectionTitle>
        <div className="card-soft divide-y">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold">
            <span>Language</span>
            <div role="group" aria-label="Language" data-keep className="flex rounded-full bg-secondary p-1">
              {(["en", "ar"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={s.lang === l} onClick={() => setState((x) => ({ ...x, lang: l }))} className={`h-9 rounded-full px-4 text-[13px] font-bold ${s.lang === l ? "bg-primary text-primary-foreground" : ""}`}>{l === "en" ? "English" : "العربية"}</button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold">Dark mode<Switch checked={s.theme === "dark"} onCheckedChange={(v) => setState((x) => ({ ...x, theme: v ? "dark" : "light" }))} /></label>
          <label className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold">Simple view (bigger text, shorter home)<Switch checked={s.easy} onCheckedChange={(v) => setState((x) => ({ ...x, easy: v }))} /></label>
          <label className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold">Notifications<Switch checked={s.settings.notifications} onCheckedChange={(v) => { setState((x) => ({ ...x, settings: { ...x.settings, notifications: v } })); toast(v ? "Notifications on" : "Notifications off"); }} /></label>
          <label className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold">Location sharing<Switch checked={s.settings.location} onCheckedChange={(v) => { setState((x) => ({ ...x, settings: { ...x.settings, location: v } })); toast(v ? "Location sharing on" : "Location sharing off"); }} /></label>
          <button type="button" onClick={() => {
            if (s.outbox.length) return void toast("Wait for signal first", { description: `${s.outbox.length} saved item${s.outbox.length > 1 ? "s" : ""} still need to be sent. Logging out now would lose them.` });
            void signOutEverywhere().then(() => toast("Signed out"));
          }} className="flex w-full items-center gap-2 px-4 py-3.5 text-sm font-semibold text-destructive"><LogOut className="size-4" /> Log out</button>
        </div>
      </section>

      {linking ? <LinkSheet kind={linking} onClose={() => setLinking(null)} /> : null}
      {redeemOpen ? <RedeemSheet onClose={() => setRedeemOpen(false)} /> : null}
    </div>
  );
}

function LinkSheet({ kind, onClose }: { kind: LinkKind; onClose: () => void }) {
  const s = useStore();
  const isMail = kind === "email";
  const [value, setValue] = useState(kind === "whatsapp" ? (s.user?.phone ?? "").replace("+971", "").replace(/\s/g, "") : "");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const label = isMail ? "Gmail" : kind === "phone" ? "phone number" : "WhatsApp";

  function submit() {
    if (!sent) {
      if (isMail ? !/^[^\s@]+@gmail\.com$/i.test(value.trim()) : !/^5\d{8}$/.test(value.replace(/\s/g, ""))) {
        return setErr(isMail ? "Enter a Gmail address, like name@gmail.com." : "Enter a UAE mobile number: 9 digits starting with 5.");
      }
      setErr("");
      setSent(true);
      toast(isMail ? "Google asked you to confirm" : "Code sent", { description: "Demo code: 1234" });
      return;
    }
    if (code !== "1234") return setErr("That code isn't right. The demo code is 1234.");
    const d = value.replace(/\s/g, "");
    const v = isMail ? value.trim().toLowerCase() : `+971 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
    updateUser(isMail ? { email: v } : kind === "phone" ? { phone: v } : { whatsapp: v });
    toast.success(kind === "whatsapp" ? "WhatsApp linked" : `${isMail ? "Gmail" : "Phone"} linked`);
    onClose();
  }

  return (
    <BottomSheet open onClose={onClose} title={`Link ${label}`} subtitle={kind === "whatsapp" ? "Get report IDs, weigh-in results and prizes on WhatsApp" : undefined}>
      <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label={isMail ? "Gmail address" : "Mobile number (+971)"} error={!sent ? err : null}>
          <input className={inputCls} disabled={sent} inputMode={isMail ? "email" : "numeric"} value={value} onChange={(e) => setValue(e.target.value)} placeholder={isMail ? "name@gmail.com" : "50 123 4567"} />
        </Field>
        {sent ? (
          <Field label="Verification code" error={err} hint="Demo code: 1234">
            <input className={`${inputCls} text-center text-2xl font-semibold tracking-[0.5em]`} inputMode="numeric" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••" />
          </Field>
        ) : null}
        <Button type="submit" className={bigBtn}>{sent ? "Verify and link" : "Send code"}</Button>
      </form>
    </BottomSheet>
  );
}

function RedeemSheet({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [won, setWon] = useState<{ name: string; code: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const left = available(s);

  return (
    <BottomSheet open onClose={onClose} title="Redeem Points" subtitle={won ? undefined : `${left.toLocaleString()} points ready to redeem`}>
      {won ? (
        <div>
          <SuccessBurst title={won.name} text="Show this code at the dock office or partner shop." />
          <p className="rounded-2xl border-2 border-dashed border-sand bg-sand/20 py-4 text-center font-mono text-2xl font-bold tracking-wider" data-testid="redeem-code">{won.code}</p>
          <p className="mt-3 text-center text-sm text-muted-foreground">Your leaderboard score is unchanged: {s.points.toLocaleString()} points.</p>
          <Button className={`${bigBtn} mt-4`} onClick={() => setWon(null)}>Back to rewards</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {REWARDS.map((r) => (
            <div key={r.id} className="card-soft grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
              <div className="min-w-0"><p className="font-semibold">{r.name}</p><p className="text-sm text-muted-foreground">{r.detail}</p><p className="mt-1 text-sm font-bold text-sea">{r.cost} pts</p></div>
              <Button className="h-10 rounded-full px-5" disabled={left < r.cost || busy} aria-label={`Redeem ${r.name}`} onClick={async () => {
                setBusy(true);
                const res = isLive(s) ? await redeemRewardLive(r.id) : redeemReward(r);
                setBusy(false);
                if (res.ok) { setErr(""); setWon({ name: r.name, code: res.code }); toast.success(`${r.name} redeemed`); } else setErr(res.error);
              }}>Redeem</Button>
            </div>
          ))}
          {REWARDS.some((r) => left < r.cost) ? <p className="text-xs text-muted-foreground">Greyed-out rewards need more points than you have ready to redeem.</p> : null}
          {err ? <p role="alert" className="text-[13px] font-medium text-destructive">{err}</p> : null}
          {s.redemptions.length ? (
            <div className="pt-2">
              <h3 className="mb-2 text-base font-semibold">Your codes</h3>
              <ul className="divide-y rounded-2xl border text-sm">
                {s.redemptions.map((x) => <li key={x.id} className="flex justify-between gap-3 px-3 py-2.5"><span>{x.reward}</span><span className="font-mono font-semibold">{x.code}</span></li>)}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
}
