import { createFileRoute } from "@tanstack/react-router";
import { Loader2, LocateFixed, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MapLazy } from "@/components/app/MapLazy";
import { SubPage } from "@/components/app/SubPage";
import { bigBtn } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { haversineKm } from "@/lib/game";
import { getPosition } from "@/lib/image";
import { AMNESTY_PORTS } from "@/lib/seed";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/amnesty")({
  head: () => ({
    meta: [
      { title: "Amnesty bins — Gargoor Ghosts" },
      { name: "description", content: "Hand in old or unlicensed fish traps with no questions asked at four Abu Dhabi ports." },
      { property: "og:title", content: "Amnesty bins — Gargoor Ghosts" },
      { property: "og:description", content: "Hand in old or unlicensed fish traps with no questions asked." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AmnestyPage,
});

function AmnestyPage() {
  const s = useStore();
  const [busy, setBusy] = useState(false);
  const [near, setNear] = useState<{ name: string; km: number; real: boolean } | null>(null);

  async function find() {
    setBusy(true);
    const p = await getPosition(s.settings.location);
    const best = AMNESTY_PORTS.map((x) => ({ name: x.name, km: Math.round(haversineKm([p.lat, p.lng], [x.lat, x.lng])) })).sort((a, b) => a.km - b.km)[0];
    setBusy(false);
    if (!best) return;
    setNear({ ...best, real: p.real });
    toast.success(`Nearest bin: ${best.name}`, { description: `About ${best.km} km away` });
  }

  return (
    <SubPage title="Amnesty Bins" intro="Old, broken or unlicensed traps? Drop them in an amnesty bin. No names taken, no questions asked, no fines.">
      <ul className="space-y-2.5 text-sm">
        {["Leave the trap in the marked bin at the port gate.", "Nobody records your name, boat or licence.", "The wire is recycled, so the trap never reaches the sea again."].map((t) => (
          <li key={t} className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-palm" />{t}</li>
        ))}
      </ul>
      <Button className={`${bigBtn} mt-5`} disabled={busy} onClick={() => void find()}>{busy ? <><Loader2 className="animate-spin" /> Finding…</> : <><LocateFixed /> Find nearest amnesty bin</>}</Button>
      {near ? <p className="mt-3 rounded-2xl bg-palm-soft p-3 text-sm" role="status"><b>{near.name}</b> is closest, about {near.km} km {near.real ? "from you" : "from Mirfa (demo position, location is off)"}.</p> : null}
      <div className="card-soft mt-4 h-64 overflow-hidden">
        <MapLazy mode="ports" traps={[]} ports={AMNESTY_PORTS} highlight={near?.name ?? null} className="size-full" />
      </div>
      <div className="card-soft mt-4 divide-y">
        {AMNESTY_PORTS.map((p) => (
          <div key={p.name} className={`flex items-center justify-between gap-3 px-4 py-3 ${near?.name === p.name ? "bg-palm-soft" : ""}`}>
            <div><p className="text-sm font-semibold">{p.name}</p><p className="text-xs text-muted-foreground">{p.hours}</p></div>
            <a className="text-sm font-semibold text-sea" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}>Directions</a>
          </div>
        ))}
      </div>
    </SubPage>
  );
}
