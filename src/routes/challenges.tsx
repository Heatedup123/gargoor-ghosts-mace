import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, CheckCircle2, Clock, Copy, Eye, GlassWater, GraduationCap, Loader2, MapPin, Navigation, Recycle, ShoppingBag, Sprout, Umbrella, Waypoints, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/app/BottomSheet";
import { PhotoPicker, type Verdict } from "@/components/app/PhotoPicker";
import { Chip, SuccessBurst, bigBtn } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { completeChallenge, completeQuiz } from "@/lib/actions";
import { QUIZ_POINTS, dailyChallenges, dailyQuiz, dayKey, fmtDate, leaderboard } from "@/lib/game";
import { getPosition } from "@/lib/image";
import { PRIZES, type Challenge } from "@/lib/seed";
import { isLive, useStore } from "@/lib/store";
import { submitQuizLive } from "@/lib/sync";
import type { LiveQuizQ, Period } from "@/lib/types";

export const Route = createFileRoute("/challenges")({
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Challenges, quiz and leaderboard — Gargoor Ghosts" },
      { name: "description", content: "A new marine quiz and fresh eco challenges every day, plus the Al Dhafra leaderboard and prizes." },
      { property: "og:title", content: "Challenges, quiz and leaderboard — Gargoor Ghosts" },
      { property: "og:description", content: "A new marine quiz and fresh eco challenges every day, plus the leaderboard and prizes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChallengesPage,
});

const TABS = [
  { id: "quiz", label: "Daily Quiz" },
  { id: "eco", label: "Eco Challenges" },
  { id: "board", label: "Leaderboard" },
] as const;

function ChallengesPage() {
  const { tab } = Route.useSearch();
  const active = TABS.find((t) => t.id === tab)?.id ?? "quiz";
  return (
    <div className="px-4 pt-4">
      <h1 className="text-[28px] font-semibold">Challenges</h1>
      <div role="tablist" className="mt-3 grid grid-cols-3 rounded-full bg-secondary p-1">
        {TABS.map((t) => (
          <Link key={t.id} to="/challenges" search={{ tab: t.id }} role="tab" aria-selected={active === t.id} className={`rounded-full py-2 text-center text-[13px] font-semibold ${active === t.id ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{t.label}</Link>
        ))}
      </div>
      <div className="mt-5">{active === "quiz" ? <Quiz /> : active === "eco" ? <Eco /> : <Board />}</div>
    </div>
  );
}

function Quiz() {
  const s = useStore();
  const live = isLive(s);
  // Signed-in accounts get today's set from the server, which also keeps the answers until you submit.
  const qs: LiveQuizQ[] = live ? (s.liveQuiz?.questions ?? []) : dailyQuiz();
  const done = s.quiz?.date === dayKey() ? s.quiz : null;
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const picked = done ? done.answers : answers;

  async function submit() {
    if (qs.some((_, i) => answers[i] == null)) return setErr("Answer all three questions first.");
    const final = qs.map((_, i) => answers[i] ?? -1);
    if (live) {
      setBusy(true);
      const r = await submitQuizLive(final);
      setBusy(false);
      if (!r.ok) return setErr(r.error);
      toast.success(`${r.score} of ${qs.length} correct`, { description: `+${r.score * QUIZ_POINTS} points` });
      return;
    }
    const score = final.filter((a, i) => a === qs[i]?.answer).length;
    completeQuiz(final, score);
    toast.success(`${score} of ${qs.length} correct`, { description: `+${score * QUIZ_POINTS} points` });
  }

  if (live && !qs.length) {
    return <p className="card-soft p-5 text-center text-sm text-muted-foreground">Today's questions load when you have signal. Reporting still works without it.</p>;
  }

  return (
    <div className="space-y-4">
      {done ? (
        <div className="rounded-[1.5rem] bg-palm-soft p-5 text-center">
          <p className="font-display text-4xl font-semibold">{done.score}/{qs.length}</p>
          <p className="mt-1 font-semibold">+{done.score * QUIZ_POINTS} points earned</p>
          <p className="mt-1 text-sm text-muted-foreground">Come back tomorrow for three new questions.</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{live && s.liveQuiz ? <><b className="text-foreground">Today: {s.liveQuiz.title}.</b> </> : null}Three new questions every day. {QUIZ_POINTS} points for each correct answer.</p>
      )}
      {qs.map((q, i) => (
        <fieldset key={q.q} className="card-soft p-4">
          <legend className="float-left mb-3 w-full text-[15px] leading-snug font-semibold"><span className="text-sea">{i + 1}.</span> {q.q}</legend>
          <div className="clear-both space-y-2">
            {q.options.map((o, j) => {
              const chosen = picked[i] === j;
              const right = done && q.answer != null && j === q.answer;
              const wrong = done && chosen && q.answer != null && j !== q.answer;
              return (
                <button key={o} type="button" disabled={!!done || busy} aria-pressed={chosen} onClick={() => { setErr(""); setAnswers(qs.map((_, k) => (k === i ? j : (answers[k] ?? null)))); }}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-start text-sm font-medium ${right ? "border-palm bg-palm-soft" : wrong ? "border-destructive bg-destructive/10" : chosen ? "border-primary bg-sea-soft" : "border-border bg-background"}`}>
                  {o}
                  {right ? <CheckCircle2 className="size-4 shrink-0 text-palm" /> : wrong ? <XCircle className="size-4 shrink-0 text-destructive" /> : null}
                </button>
              );
            })}
          </div>
          {done && q.why ? <p className="mt-3 rounded-2xl bg-secondary px-3.5 py-2.5 text-sm"><b>Why:</b> {q.why}</p> : null}
        </fieldset>
      ))}
      {err ? <p role="alert" className="text-[13px] font-medium text-destructive">{err}</p> : null}
      {!done ? <Button className={bigBtn} disabled={busy} onClick={() => void submit()}>{busy ? <><Loader2 className="animate-spin" /> Checking…</> : "Submit answers"}</Button> : null}
    </div>
  );
}

const ICONS = { beach: Umbrella, tree: Sprout, bottle: GlassWater, net: Waypoints, eye: Eye, recycle: Recycle, school: GraduationCap, bag: ShoppingBag };

function useCountdown() {
  const [left, setLeft] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      const m = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 60_000));
      setLeft(`${Math.floor(m / 60)}h ${m % 60}m`);
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return left;
}

function Eco() {
  const s = useStore();
  const list = dailyChallenges();
  const left = useCountdown();
  const today = dayKey();
  const [open, setOpen] = useState<Challenge | null>(null);
  const doneAt = (c: Challenge) => {
    const d = s.challengesDone[c.id];
    return d && dayKey(new Date(d)) === today ? d : null;
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Six fresh challenges every day. Today's set ends in <b className="text-foreground">{left}</b>.</p>
      {list.map((c) => {
        const Icon = ICONS[c.icon];
        const d = doneAt(c);
        return (
          <div key={c.id} className="card-soft grid grid-cols-[auto_minmax(0,1fr)] gap-3.5 p-4">
            <span className={`grid size-12 place-items-center rounded-2xl ${d ? "bg-palm text-primary-foreground" : "bg-palm-soft text-palm"}`}>{d ? <Check className="size-6" /> : <Icon className="size-6" />}</span>
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="leading-snug font-semibold">{c.title}</p>
                <span className="shrink-0 rounded-full bg-sand/60 px-2.5 py-0.5 text-xs font-bold text-sand-foreground">+{c.points} pts</span>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{c.detail}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="size-3.5" />{c.place}</span>
                <span className="flex items-center gap-1"><Clock className="size-3.5" />{left} left</span>
              </div>
              {d ? (
                <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-palm"><CheckCircle2 className="size-4" /> Completed {fmtDate(d)}</p>
              ) : (
                <Button size="sm" className="mt-3 h-9 rounded-full px-5" onClick={() => setOpen(c)} aria-label={`Start ${c.title}`}>Start</Button>
              )}
            </div>
          </div>
        );
      })}
      {open ? <Task c={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function Task({ c, onClose }: { c: Challenge; onClose: () => void }) {
  const s = useStore();
  const [photo, setPhoto] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number; real: boolean } | null>(null);
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  function finish() {
    if (!photo) return setErr("Add a proof photo.");
    if (!verdict) return setErr("Wait a moment while the photo is checked.");
    if (verdict.state === "rejected") return setErr("The photo doesn't show the task. Try another one.");
    if (c.needsGps && !pos) return setErr("Check in with your GPS position.");
    completeChallenge(c);
    setDone(true);
  }

  return (
    <BottomSheet open onClose={onClose} title={c.title} subtitle={done ? undefined : `${c.place} · +${c.points} points`} tall>
      {done ? (
        <div>
          <SuccessBurst title={`+${c.points} points`} text="Challenge complete. Your points are saved and reach the leaderboard as soon as you have signal." />
          <Button className={bigBtn} onClick={onClose}>Done</Button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm">{c.detail}</p>
          <div>
            <span className="mb-2 block text-[13px] font-semibold">1. Proof photo</span>
            <PhotoPicker value={photo} onChange={setPhoto} verdict={verdict} onVerdict={(v) => { setVerdict(v); setErr(""); }} expected={c.proof} />
          </div>
          {c.needsGps ? (
            <div>
              <span className="mb-2 block text-[13px] font-semibold">2. GPS check-in</span>
              {pos ? <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-palm"><CheckCircle2 className="size-4" /> Checked in at {pos.lat}, {pos.lng}{pos.real ? "" : " (demo position)"}</p> : null}
              <Button type="button" variant="secondary" className={bigBtn} disabled={locating} onClick={async () => { setLocating(true); setPos(await getPosition(s.settings.location)); setLocating(false); setErr(""); }}>
                {locating ? <><Loader2 className="animate-spin" /> Finding you…</> : <><Navigation /> {pos ? "Check in again" : "Check in here"}</>}
              </Button>
            </div>
          ) : null}
          {err ? <p role="alert" className="text-[13px] font-medium text-destructive">{err}</p> : null}
          <Button className={bigBtn} onClick={finish}>Complete</Button>
        </div>
      )}
    </BottomSheet>
  );
}

const PERIODS: { id: Period; label: string }[] = [
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
  { id: "yearly", label: "Yearly" },
];

function Board() {
  const s = useStore();
  const [period, setPeriod] = useState<Period>("monthly");
  const rows = leaderboard(s, period);
  const [first, second, third] = rows;
  const link = `https://gargoorghosts.app/join?ref=${encodeURIComponent((s.user?.name ?? "friend").split(" ")[0]?.toLowerCase() ?? "friend")}`;
  const podium = [second, first, third];
  const heights = ["h-20", "h-28", "h-16"];

  return (
    <div>
      <div role="group" aria-label="Period" className="flex gap-2">
        {PERIODS.map((p) => <Chip key={p.id} active={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</Chip>)}
      </div>

      <div className="mt-4 rounded-[1.5rem] bg-sea-gradient p-4 pb-0 text-deep-foreground">
        <p className="text-center text-sm font-semibold">Wins: {PRIZES[period]}</p>
        <div className="mt-4 grid grid-cols-3 items-end gap-2">
          {podium.map((r, i) => r ? (
            <div key={`${r.rank}-${r.name}`} className="text-center">
              <div className={`mx-auto grid place-items-center rounded-full font-display font-semibold ${i === 1 ? "size-16 bg-sand text-xl text-sand-foreground ring-4 ring-sand/40" : "size-12 bg-background/20"}`}>{r.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>
              <p className="mt-1.5 truncate text-xs font-semibold">{r.you ? "You" : r.name}</p>
              <p className="text-[11px] tabular-nums opacity-80">{r.points.toLocaleString()} pts</p>
              <div className={`mt-2 grid place-items-start justify-center rounded-t-2xl bg-background/15 pt-2 font-display text-2xl font-semibold ${heights[i]}`}>{r.rank}</div>
            </div>
          ) : <div key={i} />)}
        </div>
      </div>

      <ol className="card-soft mt-4 divide-y">
        {rows.slice(3).map((r) => (
          <li key={`${r.rank}-${r.name}`} className={`flex items-center gap-3 px-4 py-3 ${r.you ? "bg-sand/35" : ""}`} {...(r.you ? { "data-testid": "you-row" } : {})}>
            <span className="w-6 text-center text-sm font-bold text-muted-foreground tabular-nums">{r.rank}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{r.name}{r.you ? " (you)" : ""}</span>
              <span className="block text-xs text-muted-foreground capitalize">{r.kind} · {r.home}</span>
            </span>
            <span className="text-sm font-bold tabular-nums">{r.points.toLocaleString()}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 px-1 text-xs text-muted-foreground">{isLive(s) ? "Real accounts only, updated as people earn points. " : "Demo mode: sample names. Sign in to join the real leaderboard. "}Redeeming rewards never lowers your rank.</p>

      <div className="mt-5 rounded-[1.5rem] border-2 border-dashed border-sand bg-sand/20 p-4">
        <p className="font-semibold">Invite a fisherman</p>
        <p className="mt-1 text-sm text-muted-foreground">Both of you get 100 pts when they verify their first trap.</p>
        <div className="mt-3 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-full bg-card px-3.5 py-2.5 text-xs">{link}</code>
          <Button className="h-10 shrink-0 rounded-full" onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              toast.success("Invite link copied");
            } catch {
              toast("Copy this link", { description: link });
            }
          }}><Copy /> Share</Button>
        </div>
      </div>
    </div>
  );
}
