import { createFileRoute, Link } from "@tanstack/react-router";
import { Anchor, ChevronRight, Fish, Flame, HandHeart, Leaf, Lightbulb, Scale, Target, Turtle, Waves, Wind } from "lucide-react";
import { MapLazy } from "@/components/app/MapLazy";
import { SectionTitle, useUI } from "@/components/app/ui";
import { available, compass, dailyChallenges, dayKey, leaderboard, liveWeather, publicView, timeAgo, userStats, weather } from "@/lib/game";
import { setState, useStore } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gargoor Ghosts — rewards for a cleaner Al Dhafra sea" },
      { name: "description", content: "Report abandoned gargoor fish traps, earn points and prizes, and help protect dugongs and turtles in Al Dhafra." },
      { property: "og:title", content: "Gargoor Ghosts — rewards for a cleaner Al Dhafra sea" },
      { property: "og:description", content: "Report abandoned gargoor fish traps, earn points and prizes, and help protect dugongs and turtles." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const s = useStore();
  const ui = useUI();
  const st = userStats(s);
  const lw = liveWeather(s.weather);
  const w = lw ?? weather();
  const easy = s.easy;
  const mine = s.traps.filter((t) => t.mine).slice(0, 3);
  const top = leaderboard(s, "monthly").slice(0, 3);
  const challenge = dailyChallenges()[0];
  const quizDone = s.quiz?.date === dayKey();
  const first = s.user?.name.split(" ")[0] ?? "";

  const pub = publicView(s);

  const actions = [
    { label: "Report a Trap", hint: "Works with no signal", icon: Fish, tone: "bg-coral text-coral-foreground", go: () => ui.open({ kind: "report" }) },
    { label: "Log Wildlife Sighting", hint: "Dugong, turtle or dolphin", icon: Turtle, tone: "bg-sea text-primary-foreground", go: () => ui.open({ kind: "wildlife" }) },
    { label: "Request Dock Weigh-In", hint: "Turn a trap into points", icon: Scale, tone: "bg-sand text-sand-foreground", go: () => ui.open({ kind: "dock" }) },
  ];

  const activity = (
      <section>
        <SectionTitle>Recent activity</SectionTitle>
        <div className="card-soft divide-y">
          {s.activity.slice(0, easy ? 3 : 5).map((a) => (
            <div key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
              <span className="grid size-9 place-items-center rounded-full bg-secondary"><Anchor className="size-4" /></span>
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{a.text}</p><p className="text-xs text-muted-foreground">{timeAgo(a.date)}</p></div>
              <span className={`text-sm font-bold ${a.pts > 0 ? "text-palm" : "text-muted-foreground"}`}>{a.pts > 0 ? `+${a.pts}` : a.kind === "trap" ? "pending" : "—"}</span>
            </div>
          ))}
          {s.activity.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">Nothing yet. Report a trap or play today's quiz to get started.</p> : null}
        </div>
      </section>
  );
  const leaders = (
      <section>
        <SectionTitle action={<Link to="/challenges" search={{ tab: "board" }} className="text-sm font-semibold text-sea">Full leaderboard</Link>}>This month's leaders</SectionTitle>
        <div className="card-soft divide-y">
          {top.map((r) => (
            <div key={`${r.rank}-${r.name}`} className={`flex items-center gap-3 px-4 py-3 ${r.you ? "bg-sea-soft" : ""}`}>
              <span className={`grid size-8 place-items-center rounded-full text-sm font-bold ${r.rank === 1 ? "bg-sand text-sand-foreground" : "bg-secondary"}`}>{r.rank}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.name} {r.you ? "(you)" : ""}</span>
              <span className="text-sm font-bold tabular-nums">{r.points.toLocaleString()} pts</span>
            </div>
          ))}
        </div>
      </section>
  );

  return (
    <div className="space-y-6 px-4 pt-4">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-sea-gradient p-5 text-deep-foreground shadow-lg">
        <svg className="absolute inset-x-0 bottom-0 w-full opacity-20" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden>
          <path d="M0 30c40-22 80-22 120 0s80 22 120 0 80-22 160 0v30H0z" fill="currentColor" />
        </svg>
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-deep-foreground/80">Ahlan,</p>
            <h1 className="text-2xl font-semibold">{first}</h1>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-background/15 px-3 py-1.5 text-sm font-bold backdrop-blur-sm">
            <Flame className="size-4 text-sand" /> {s.streak} day streak 🔥
          </div>
        </div>
        <div className="relative mt-5 flex items-end justify-between gap-3">
          <div>
            <div className="font-display text-5xl leading-none font-semibold tabular-nums" data-testid="points">{s.points.toLocaleString()}</div>
            <div className="mt-1.5 text-sm text-deep-foreground/80">points earned</div>
          </div>
          <Link to="/profile" className="rounded-2xl bg-background/15 px-3.5 py-2 text-end backdrop-blur-sm">
            <div className="text-lg leading-none font-bold tabular-nums">{available(s).toLocaleString()}</div>
            <div className="mt-1 text-[11px] text-deep-foreground/80">ready to redeem</div>
          </Link>
        </div>
      </section>

      {easy ? (
        <section className="space-y-3">
          {actions.map((a, i) => (
            <button key={a.label} type="button" onClick={a.go} className={`flex w-full items-center gap-4 rounded-[1.5rem] p-4 text-start shadow-sm ${i === 0 ? "bg-coral text-coral-foreground" : "card-soft"}`}>
              <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${i === 0 ? "bg-background/20" : a.tone}`}><a.icon className="size-7" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-tight font-semibold">{a.label}</span>
                <span className={`block text-sm ${i === 0 ? "opacity-90" : "text-muted-foreground"}`}>{a.hint}</span>
              </span>
              <ChevronRight className="size-6 shrink-0 opacity-70" />
            </button>
          ))}
        </section>
      ) : (
        <section className="grid grid-cols-3 gap-2.5">
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={a.go} className="card-soft flex flex-col items-center gap-2.5 px-2 py-4 text-center text-[12.5px] leading-tight font-semibold">
              <span className={`grid size-12 place-items-center rounded-2xl ${a.tone}`}><a.icon className="size-6" /></span>
              {a.label}
            </button>
          ))}
        </section>
      )}

      <section className={`card-soft p-4 ${w.safe ? "" : "border-coral/50"}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Weather &amp; tides today</p>
            <p className="mt-1 text-lg font-semibold">Safe to haul? <span className={w.safe ? "text-palm" : "text-coral"}>{w.safe ? "Yes, calm seas" : w.shamal ? "No, shamal warning" : "Take care, choppy"}</span></p>
          </div>
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${w.safe ? "bg-palm-soft text-palm" : "bg-coral/15 text-coral"}`}><Wind className="size-6" /></span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-2xl bg-secondary/70 py-2"><div className="font-bold">{w.wind} kt</div><div className="text-[11px] text-muted-foreground">{lw ? `${compass(lw.dir)} wind` : "NW wind"}</div></div>
          <div className="rounded-2xl bg-secondary/70 py-2"><div className="font-bold">{w.waves} m</div><div className="text-[11px] text-muted-foreground">waves</div></div>
          <div className="rounded-2xl bg-secondary/70 py-2"><div className="font-bold">{w.temp}°C</div><div className="text-[11px] text-muted-foreground">air</div></div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
          <p className="flex items-center gap-1.5"><Waves className="size-4 text-sea" /> <b>Mirfa</b> high {w.mirfa.high} · low {w.mirfa.low}</p>
          <p className="flex items-center gap-1.5"><Waves className="size-4 text-sea" /> <b>Dalma</b> high {w.dalma.high} · low {w.dalma.low}</p>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="weather-source">
          <span className={`size-2 rounded-full ${lw ? "bg-palm" : "bg-sand"}`} />
          {lw ? `Live reading, updated ${timeAgo(lw.updatedAt)}. Refreshes every half hour.` : "Sample forecast. Live readings load when you have signal."}
        </p>
      </section>

      {easy ? (
        <>
          <section>
            <SectionTitle action={<Link to="/map" className="text-sm font-semibold text-sea">Open map</Link>}>My reports</SectionTitle>
            <div className="card-soft divide-y">
              {mine.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0"><p className="truncate font-semibold">{t.id} · {t.zone}</p><p className="text-sm text-muted-foreground">{timeAgo(t.date)}</p></div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${t.queued ? "bg-sand text-sand-foreground" : "bg-secondary"}`}>{t.queued ? "Saved on phone" : t.status}</span>
                </div>
              ))}
              {mine.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">No reports yet. Tap Report a Trap when you find one.</p> : null}
            </div>
          </section>
          {leaders}
          {activity}
          <button type="button" onClick={() => setState((x) => ({ ...x, easy: false }))} className="w-full rounded-full border py-3 text-sm font-semibold text-muted-foreground">Show the full home screen</button>
        </>
      ) : null}

      {easy ? null : (<>

      <section>
        <SectionTitle action={<Link to="/map" className="text-sm font-semibold text-sea">Open map</Link>}>Ghost trap heatmap</SectionTitle>
        <Link to="/map" aria-label="Open the full heatmap" className="card-soft relative block h-44 overflow-hidden">
          <MapLazy mode="heat" traps={s.traps} fuzzed={pub} interactive={false} className="size-full" />
          <span className="absolute inset-0 z-10" />
          <span className="absolute start-3 bottom-3 z-10 rounded-full bg-card/95 px-3 py-1.5 text-xs font-bold shadow">{s.traps.filter((t) => t.status === "Detected" || t.status === "Hauled").length} traps still on the seabed</span>
        </Link>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Link to="/challenges" search={{ tab: "quiz" }} className="card-soft p-4">
          <span className="grid size-10 place-items-center rounded-2xl bg-sand/60 text-sand-foreground"><Lightbulb className="size-5" /></span>
          <p className="mt-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Today's Quiz</p>
          <p className="mt-0.5 leading-snug font-semibold">{quizDone ? `Done: ${s.quiz?.score}/3 correct` : "3 questions, 30 points"}</p>
          <p className="mt-2 flex items-center text-xs font-semibold text-sea">{quizDone ? "See answers" : "Play now"} <ChevronRight className="size-3.5" /></p>
        </Link>
        {challenge ? (
          <Link to="/challenges" search={{ tab: "eco" }} className="card-soft p-4">
            <span className="grid size-10 place-items-center rounded-2xl bg-palm-soft text-palm"><Target className="size-5" /></span>
            <p className="mt-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Today's Challenge</p>
            <p className="mt-0.5 leading-snug font-semibold">{challenge.title}</p>
            <p className="mt-2 flex items-center text-xs font-semibold text-sea">+{challenge.points} pts <ChevronRight className="size-3.5" /></p>
          </Link>
        ) : null}
      </section>

      <Link to="/volunteer" className="card-soft flex items-center gap-4 p-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sea-soft text-sea"><HandHeart className="size-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Volunteering</span>
          <span className="block text-sm text-muted-foreground">{st.hours} hours logged. Join an activity and earn more.</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" />
      </Link>

      <section className="flex items-center gap-4 rounded-[1.5rem] bg-palm-soft p-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-palm text-primary-foreground"><Leaf className="size-6" /></span>
        <p className="text-[15px] leading-snug">You've saved <b className="font-display text-xl" data-testid="co2">{st.co2} kg</b> of CO₂ equivalent by recovering {st.kg} kg of ghost gear.</p>
      </section>

      {activity}

      {leaders}
      </>)}
    </div>
  );
}