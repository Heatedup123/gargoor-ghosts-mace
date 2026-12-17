import { createFileRoute } from "@tanstack/react-router";
import { EyeOff, MapPinPlus, Route as RouteIcon, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/app/BottomSheet";
import { MapLazy } from "@/components/app/MapLazy";
import type { MapMode } from "@/components/app/MapView";
import { Chip, useUI } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { filterByRange, fmtDate, fuzz, patrolRoute, publicView } from "@/lib/game";
import { photoSrc } from "@/lib/photos";
import { DAY, EVENTS } from "@/lib/seed";
import { setState, useStore } from "@/lib/store";
import { fetchTrapPhoto } from "@/lib/sync";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Ghost trap heatmap — Gargoor Ghosts" },
      { name: "description", content: "Live heatmap of abandoned fish traps off Al Dhafra, with trap pins, clean zones and cleanup events." },
      { property: "og:title", content: "Ghost trap heatmap — Gargoor Ghosts" },
      { property: "og:description", content: "Live heatmap of abandoned fish traps off Al Dhafra." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapPage,
});

const MODES: { id: MapMode; label: string }[] = [
  { id: "heat", label: "Heatmap View" },
  { id: "pins", label: "Trap Pins View" },
  { id: "clean", label: "Clean Zones View" },
  { id: "events", label: "Cleanup Events View" },
];
const RANGES = [
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "all", label: "All Time" },
] as const;
const STATUS_TONE = { Detected: "bg-coral text-coral-foreground", Hauled: "bg-sand text-sand-foreground", Weighed: "bg-sea text-primary-foreground", Recycled: "bg-palm text-primary-foreground" } as const;

function MapPage() {
  const s = useStore();
  const ui = useUI();
  const [mode, setMode] = useState<MapMode>("heat");
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("all");
  // People with the Public role never get the exact view.
  const pub = publicView(s);
  const [fuzzedOn, setFuzzed] = useState(false);
  const fuzzed = pub || fuzzedOn;
  const [picking, setPicking] = useState(false);
  const [route, setRoute] = useState<ReturnType<typeof patrolRoute> | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const traps = useMemo(() => filterByRange(s.traps, range), [s.traps, range]);
  const trap = s.traps.find((t) => t.id === openId) ?? null;
  const hidden = pub && !!trap && !trap.mine;
  const shown = trap ? (fuzzed && !trap.mine ? fuzz(trap.lat, trap.lng) : [trap.lat, trap.lng]) : null;
  // Photos of shared reports are fetched when the report is opened, not with the whole map.
  const [remote, setRemote] = useState<Record<string, string | null>>({});
  const needsPhoto = trap?.photo === "remote" && !hidden && !(trap.id in remote) ? trap.id : null;
  useEffect(() => {
    if (!needsPhoto) return;
    let live = true;
    void fetchTrapPhoto(needsPhoto).then((p) => { if (live) setRemote((r) => ({ ...r, [needsPhoto]: p })); });
    return () => { live = false; };
  }, [needsPhoto]);
  const trapPhoto = trap && !hidden ? (trap.photo === "remote" ? (remote[trap.id] ?? null) : photoSrc(trap.photo)) : null;

  function suggest() {
    if (route) return setRoute(null);
    const r = patrolRoute(traps);
    if (r.path.length < 2) return void toast("No traps on the seabed in this period. Try All Time.");
    setRoute(r);
    setMode("heat");
    toast.success(`Patrol route: ${r.km} km`, { description: `Mirfa port → ${r.names.join(" → ")}` });
  }

  return (
    <div className="relative -mb-28 h-[calc(100dvh-3.6rem)] overflow-hidden">
      <MapLazy
        mode={mode}
        traps={traps}
        sightings={s.sightings}
        fuzzed={fuzzed}
        route={route?.path ?? null}
        picking={picking}
        onPick={(lat, lng) => { setPicking(false); ui.open({ kind: "report", lat, lng }); }}
        onTrap={setOpenId}
        className="absolute inset-0 [--map-bottom:5.4rem]"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2 pt-3">
        <div role="group" aria-label="Map view" className="no-scrollbar pointer-events-auto flex gap-2 overflow-x-auto px-3">
          {MODES.map((m) => <Chip key={m.id} active={mode === m.id} onClick={() => setMode(m.id)} className="shadow-md">{m.label}</Chip>)}
        </div>
        <div className="no-scrollbar pointer-events-auto flex gap-2 overflow-x-auto px-3">
          {RANGES.map((r) => <Chip key={r.id} active={range === r.id} onClick={() => { setRange(r.id); setRoute(null); }} className="px-3 py-1.5 text-xs shadow-md">{r.label}</Chip>)}
          {pub ? null : <Chip active={fuzzed} onClick={() => setFuzzed(!fuzzed)} className="px-3 py-1.5 text-xs shadow-md"><span className="flex items-center gap-1.5"><EyeOff className="size-3.5" /> Fuzzed public view</span></Chip>}
        </div>
        {pub ? <p data-testid="public-note" className="pointer-events-auto mx-3 flex items-start gap-2 rounded-2xl bg-card/95 px-3 py-2 text-xs shadow-md"><EyeOff className="mt-0.5 size-3.5 shrink-0" /> Public view: positions are blurred to a 2 km grid, and names, notes and photos are hidden to protect fishermen's spots.</p> : fuzzed ? <p className="pointer-events-auto mx-3 rounded-2xl bg-card/95 px-3 py-2 text-xs shadow-md">Positions are blurred to a 2 km grid. This is what the public sees, so nobody can read a fisherman's secret spots from a report.</p> : null}
        {picking ? (
          <p className="pointer-events-auto mx-3 flex items-center justify-between gap-2 rounded-2xl bg-coral px-3 py-2 text-sm font-semibold text-coral-foreground shadow-md">
            Tap the map where the trap is
            <button type="button" aria-label="Cancel" onClick={() => setPicking(false)}><X className="size-4" /></button>
          </p>
        ) : null}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-[6.5rem] z-10 space-y-2 px-3">
        {mode === "heat" ? (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-card/95 px-3 py-1.5 text-[11px] font-semibold shadow-md">
            Few <span className="h-2 w-24 rounded-full" style={{ background: "linear-gradient(90deg,#3fae6a,#f4d03f,#f28c28,#e03a2f)" }} /> Many traps
          </div>
        ) : mode === "pins" ? (
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-card/95 px-3 py-1.5 text-[11px] font-semibold shadow-md">
            {(["Detected", "Hauled", "Weighed", "Recycled"] as const).map((k) => <span key={k} className="flex items-center gap-1"><span className={`size-2.5 rounded-full ${STATUS_TONE[k].split(" ")[0]}`} />{k}</span>)}
          </div>
        ) : null}
        {route ? <p className="pointer-events-auto rounded-2xl bg-card/95 px-3 py-2 text-xs shadow-md"><b>{route.km} km patrol.</b> Mirfa port → {route.names.join(" → ")}</p> : null}
        <div className={`pointer-events-auto me-16 grid gap-2 ${pub ? "grid-cols-1" : "grid-cols-2"}`}>
          <Button className="h-11 rounded-full bg-coral text-coral-foreground shadow-lg hover:bg-coral/90" onClick={() => { setPicking(true); setMode("pins"); }}><MapPinPlus /> Report trap here</Button>
          {pub ? null : <Button className="h-11 rounded-full shadow-lg" onClick={suggest}><RouteIcon /> {route ? "Clear route" : "Suggest patrol route"}</Button>}
        </div>
      </div>

      {mode === "events" ? (
        <div className="no-scrollbar absolute inset-x-0 bottom-[10.5rem] z-10 flex gap-3 overflow-x-auto px-3">
          {EVENTS.map((e) => {
            const joined = s.eventsJoined.includes(e.id);
            return (
              <div key={e.id} className="card-soft w-60 shrink-0 p-3.5">
                <p className="leading-snug font-semibold">{e.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{fmtDate(new Date(Date.now() + e.inDays * DAY).toISOString())} · {e.time}</p>
                <p className="text-xs text-muted-foreground">{e.place} · {e.going + (joined ? 1 : 0)} going</p>
                <Button size="sm" variant={joined ? "secondary" : "default"} className="mt-2.5 h-9 w-full rounded-full" onClick={() => {
                  setState((x) => ({ ...x, eventsJoined: joined ? x.eventsJoined.filter((i) => i !== e.id) : [...x.eventsJoined, e.id] }));
                  toast.success(joined ? "You left this cleanup" : "You're in. See you there");
                }}>{joined ? "Going ✓ (tap to leave)" : "Join cleanup"}</Button>
              </div>
            );
          })}
        </div>
      ) : null}

      <BottomSheet open={!!trap} onClose={() => setOpenId(null)} title={trap ? `Trap ${trap.id}` : "Trap"} subtitle={trap ? `Near ${trap.zone}` : undefined}>
        {trap ? (
          <div>
            {trapPhoto ? <img src={trapPhoto} alt={`Trap ${trap.id}`} loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover" /> : <div className="grid aspect-[4/3] w-full place-items-center rounded-3xl bg-secondary text-sm text-muted-foreground">{hidden ? "Photo hidden in the public view" : needsPhoto ? "Loading photo…" : trap.photo === "remote" ? "Photo needs signal to load" : "Marked by GPS pin, no photo"}</div>}
            <div className="mt-4 flex items-center justify-between">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_TONE[trap.status]}`}>{trap.status}</span>
              {trap.queued ? <span className="text-xs font-semibold text-coral">Saved on phone, sends with signal</span> : null}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">Weight</dt><dd className="font-semibold">{trap.weightKg != null ? `${trap.weightKg} kg` : "Not weighed yet"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Found by</dt><dd className="font-semibold">{hidden ? "Anonymous" : trap.finder}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Date</dt><dd className="font-semibold">{fmtDate(trap.date)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Position {fuzzed && !trap.mine ? "(blurred)" : ""}</dt><dd className="font-semibold">{shown?.[0]}, {shown?.[1]}</dd></div>
            </dl>
            {trap.notes && !hidden ? <p className="mt-3 rounded-2xl bg-secondary p-3 text-sm">{trap.notes}</p> : null}
            <ol className="mt-5 grid grid-cols-4 gap-1.5 text-center text-[11px] font-semibold">
              {(["Detected", "Hauled", "Weighed", "Recycled"] as const).map((k, i, all) => {
                const on = all.indexOf(trap.status) >= i;
                return <li key={k}><span className={`mb-1.5 block h-1.5 rounded-full ${on ? "bg-palm" : "bg-border"}`} /><span className={on ? "" : "text-muted-foreground"}>{k}</span></li>;
              })}
            </ol>
            {trap.mine && trap.weightKg == null ? <Button className="mt-5 h-12 w-full rounded-full" onClick={() => { setOpenId(null); ui.open({ kind: "dock" }); }}>Request dock weigh-in</Button> : null}
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
