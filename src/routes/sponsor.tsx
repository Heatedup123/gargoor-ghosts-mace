import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, MapPin } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/app/BottomSheet";
import { SubPage } from "@/components/app/SubPage";
import { SuccessBurst, bigBtn } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { fmtDate, uid } from "@/lib/game";
import { DAY, TRIPS } from "@/lib/seed";
import { setState, useStore } from "@/lib/store";

export const Route = createFileRoute("/sponsor")({
  head: () => ({
    meta: [
      { title: "Sponsor a fisherman — Gargoor Ghosts" },
      { name: "description", content: "Fund a fisherman's next ghost trap recovery trip off Al Dhafra with AED 100, 250 or 500." },
      { property: "og:title", content: "Sponsor a fisherman — Gargoor Ghosts" },
      { property: "og:description", content: "Fund a fisherman's next ghost trap recovery trip off Al Dhafra." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SponsorPage,
});

function SponsorPage() {
  const s = useStore();
  const [done, setDone] = useState<{ name: string; amount: number } | null>(null);
  const total = (name: string) => s.sponsorships.filter((x) => x.fisher === name).reduce((a, x) => a + x.amount, 0);

  return (
    <SubPage title="Sponsor a Fisherman" intro="Fuel is the biggest cost of a recovery trip. Pick a fisherman and help cover his next one.">
      <div className="space-y-4">
        {TRIPS.map((t) => (
          <article key={t.name} className="card-soft p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-sea-soft font-bold">{t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{t.name}</p><p className="text-sm text-muted-foreground">{t.plan}</p></div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" />Next trip {fmtDate(new Date(Date.now() + t.inDays * DAY).toISOString())}</span>
              <span className="flex items-center gap-1.5"><MapPin className="size-3.5" />{t.zone}</span>
              {total(t.name) ? <span className="font-semibold text-palm">You gave AED {total(t.name)}</span> : null}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[100, 250, 500].map((amount) => (
                <Button key={amount} variant={amount === 250 ? "default" : "secondary"} className="h-10 rounded-full" aria-label={`Sponsor ${t.name} AED ${amount}`} onClick={() => {
                  setState((x) => ({ ...x, sponsorships: [{ id: uid(), fisher: t.name, amount, date: new Date().toISOString() }, ...x.sponsorships] }));
                  setDone({ name: t.name, amount });
                  toast.success("Sponsorship recorded");
                }}>AED {amount}</Button>
              ))}
            </div>
          </article>
        ))}
      </div>
      <BottomSheet open={!!done} onClose={() => setDone(null)} title="Thank you">
        {done ? (
          <div>
            <SuccessBurst title="Shukran jazeelan!" text={`Your AED ${done.amount} goes toward ${done.name}'s next recovery trip. You'll see what he hauls in Community Stories.`} />
            <p className="mb-4 text-center text-xs text-muted-foreground">This demo does not take a real payment.</p>
            <Button className={bigBtn} onClick={() => setDone(null)}>Done</Button>
          </div>
        ) : null}
      </BottomSheet>
    </SubPage>
  );
}
