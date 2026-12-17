import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Lock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { SubPage } from "@/components/app/SubPage";
import { Button } from "@/components/ui/button";
import { STICKER_TRAPS, userStats } from "@/lib/game";
import { PARTNERS } from "@/lib/seed";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/discounts")({
  head: () => ({
    meta: [
      { title: "Eco-business discounts — Gargoor Ghosts" },
      { name: "description", content: "Partner discounts in Al Dhafra for fishermen who hold the Ghost-Free Boat sticker." },
      { property: "og:title", content: "Eco-business discounts — Gargoor Ghosts" },
      { property: "og:description", content: "Partner discounts for fishermen who hold the Ghost-Free Boat sticker." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscountsPage,
});

function DiscountsPage() {
  const s = useStore();
  const unlocked = s.sticker === "earned";
  const verified = userStats(s).verified;

  return (
    <SubPage title="Eco-Business Discounts" intro="Local businesses that back Ghost-Free boats.">
      {!unlocked ? (
        <div className="mb-4 rounded-[1.5rem] border-2 border-dashed border-sand bg-sand/20 p-4">
          <p className="flex items-center gap-2 font-semibold"><Lock className="size-4" /> Codes are locked</p>
          <p className="mt-1 text-sm text-muted-foreground">Earn the Ghost-Free Boat sticker by verifying {STICKER_TRAPS} traps. You have {verified} so far.</p>
          <Link to="/profile" className="mt-2 inline-block text-sm font-semibold text-sea">Check my sticker status</Link>
        </div>
      ) : null}
      <div className="space-y-3">
        {PARTNERS.map((p) => (
          <article key={p.name} className="card-soft p-4">
            <p className="font-semibold">{p.name}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />{p.place}</p>
            <p className="mt-2 text-sm">{p.offer}</p>
            <div className="mt-3 flex items-center gap-2">
              <code className={`min-w-0 flex-1 rounded-full bg-secondary px-4 py-2.5 text-center text-sm font-bold tracking-wider ${unlocked ? "" : "blur-[5px] select-none"}`} aria-hidden={!unlocked}>{unlocked ? p.code : "LOCKED000"}</code>
              <Button className="h-10 shrink-0 rounded-full" disabled={!unlocked} aria-label={`Copy code for ${p.name}`} onClick={async () => {
                try {
                  await navigator.clipboard.writeText(p.code);
                  toast.success("Code copied");
                } catch {
                  toast(`Code: ${p.code}`);
                }
              }}><Copy /> Copy</Button>
            </div>
          </article>
        ))}
      </div>
    </SubPage>
  );
}
