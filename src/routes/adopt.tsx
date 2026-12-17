import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/app/BottomSheet";
import { SubPage } from "@/components/app/SubPage";
import { Field, SuccessBurst, bigBtn, inputCls } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { drawCertificate } from "@/lib/certificate";
import { fmtDate, uid } from "@/lib/game";
import { downloadDataUrl } from "@/lib/image";
import { photoSrc } from "@/lib/photos";
import { setState, useStore } from "@/lib/store";
import type { Trap } from "@/lib/types";

export const Route = createFileRoute("/adopt")({
  head: () => ({
    meta: [
      { title: "Adopt a trap — Gargoor Ghosts" },
      { name: "description", content: "Companies can adopt a recovered ghost trap for AED 250 or 500 and receive a certificate with its GPS position and photos." },
      { property: "og:title", content: "Adopt a trap — Gargoor Ghosts" },
      { property: "og:description", content: "Adopt a recovered ghost trap and receive a certificate with its GPS position and photos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdoptPage,
});

const TIERS = [
  { price: 250, name: "Reef Friend", text: "Covers hauling and recycling of one trap." },
  { price: 500, name: "Sea Guardian", text: "One trap, plus fuel for the fisher's next patrol." },
];

function certificate(company: string, t: Trap, tier: number, id: string) {
  return drawCertificate({
    kicker: "Ghost trap adoption",
    title: tier === 500 ? "Sea Guardian" : "Reef Friend",
    name: company,
    lines: [`adopted ghost trap ${t.id}, recovered near ${t.zone}`, `at ${t.lat}° N, ${t.lng}° E (${t.weightKg ?? "—"} kg of wire removed)`, `with a contribution of AED ${tier}.`],
    id,
  });
}

function AdoptPage() {
  const s = useStore();
  const [pick, setPick] = useState<{ trap: Trap; tier: number } | null>(null);
  const [company, setCompany] = useState(s.user?.role === "company" ? (s.user?.name ?? "") : "");
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ id: string; company: string; trap: Trap; tier: number } | null>(null);
  const adopted = new Set(s.adoptions.map((a) => a.trapId));
  const traps = s.traps.filter((t) => t.weightKg != null && !adopted.has(t.id)).slice(0, 4);

  function adopt() {
    if (!pick) return;
    if (company.trim().length < 2) return setErr("Enter the company name for the certificate.");
    const id = `AD-${uid()}`;
    setState((x) => ({ ...x, adoptions: [{ id, trapId: pick.trap.id, company: company.trim(), tier: pick.tier, date: new Date().toISOString() }, ...x.adoptions] }));
    setDone({ id, company: company.trim(), trap: pick.trap, tier: pick.tier });
    setPick(null);
    toast.success("Trap adopted");
  }

  return (
    <SubPage title="Adopt a Trap" intro="For companies. Pay for one recovered ghost trap to be hauled and recycled, and get a certificate you can share.">
      <div className="grid grid-cols-2 gap-3">
        {TIERS.map((t) => (
          <div key={t.price} className="card-soft p-4">
            <p className="font-display text-2xl font-semibold">AED {t.price}</p>
            <p className="font-semibold">{t.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {traps.map((t) => (
          <article key={t.id} className="card-soft overflow-hidden">
            <div className="grid grid-cols-2 gap-0.5">
              {[["Before", "seabed"], ["After", t.photo ?? "hauled"]].map(([l, img]) => (
                <div key={l} className="relative"><img src={photoSrc(img ?? null) ?? ""} alt={`${l} photo of trap ${t.id}`} loading="lazy" className="aspect-[4/3] w-full object-cover" /><span className="absolute top-2 left-2 rounded-full bg-deep/75 px-2 py-0.5 text-[11px] font-bold text-deep-foreground">{l}</span></div>
              ))}
            </div>
            <div className="p-4">
              <p className="font-semibold">Trap {t.id} · {t.zone}</p>
              <p className="text-sm text-muted-foreground">{t.lat}, {t.lng} · {t.weightKg} kg · hauled by {t.finder} · {fmtDate(t.date)}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {TIERS.map((tier) => <Button key={tier.price} variant={tier.price === 500 ? "default" : "secondary"} className="h-10 rounded-full" onClick={() => { setErr(""); setPick({ trap: t, tier: tier.price }); }}>Adopt · AED {tier.price}</Button>)}
              </div>
            </div>
          </article>
        ))}
        {traps.length === 0 ? <p className="card-soft p-5 text-center text-sm text-muted-foreground">Every weighed trap has been adopted. New ones appear after each dock weigh-in.</p> : null}
      </div>

      {s.adoptions.length ? (
        <div className="mt-6">
          <h2 className="mb-2.5 px-1 text-[19px] font-semibold">Your adoptions</h2>
          <div className="card-soft divide-y">
            {s.adoptions.map((a) => {
              const t = s.traps.find((x) => x.id === a.trapId);
              return (
                <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{a.company}</p><p className="text-xs text-muted-foreground">Trap {a.trapId} · AED {a.tier}</p></div>
                  {t ? <Button size="sm" variant="secondary" className="h-9 rounded-full" aria-label={`Download certificate ${a.id}`} onClick={() => { downloadDataUrl(certificate(a.company, t, a.tier, a.id), `adoption-${a.id}.png`); toast.success("Certificate downloaded"); }}><Download /> Certificate</Button> : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <BottomSheet open={!!pick} onClose={() => setPick(null)} title="Confirm adoption" subtitle={pick ? `Trap ${pick.trap.id} · AED ${pick.tier}` : undefined}>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); adopt(); }}>
          <Field label="Company name on the certificate" error={err}>
            <input className={inputCls} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Dhafra Marine Supplies" />
          </Field>
          <p className="text-xs text-muted-foreground">This demo does not take a real payment.</p>
          <Button type="submit" className={bigBtn}>Adopt and create certificate</Button>
        </form>
      </BottomSheet>

      <BottomSheet open={!!done} onClose={() => setDone(null)} title="Adoption complete">
        {done ? (
          <div>
            <SuccessBurst title="Shukran!" text={`${done.company} adopted trap ${done.trap.id}.`} />
            <img src={certificate(done.company, done.trap, done.tier, done.id)} alt="Certificate preview" className="w-full rounded-2xl border" />
            <Button className={`${bigBtn} mt-4`} onClick={() => { downloadDataUrl(certificate(done.company, done.trap, done.tier, done.id), `adoption-${done.id}.png`); toast.success("Certificate downloaded"); }}><Download /> Download certificate</Button>
          </div>
        ) : null}
      </BottomSheet>
    </SubPage>
  );
}
