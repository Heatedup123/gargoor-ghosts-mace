import { createFileRoute } from "@tanstack/react-router";
import { Heart, ImagePlus, PenLine, Trophy } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/app/BottomSheet";
import { SubPage } from "@/components/app/SubPage";
import { Field, bigBtn, inputCls } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { timeAgo, uid } from "@/lib/game";
import { fileToDataUrl } from "@/lib/image";
import { photoSrc } from "@/lib/photos";
import { setState, useStore } from "@/lib/store";

export const Route = createFileRoute("/stories")({
  head: () => ({
    meta: [
      { title: "Community stories — Gargoor Ghosts" },
      { name: "description", content: "Before and after photos from fishermen, students and volunteers cleaning up Al Dhafra's sea and shores." },
      { property: "og:title", content: "Community stories — Gargoor Ghosts" },
      { property: "og:description", content: "Before and after photos from the people cleaning up Al Dhafra's sea and shores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StoriesPage,
});

function StoriesPage() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const top = [...s.stories].sort((a, b) => b.likes - a.likes)[0]?.id;

  return (
    <SubPage title="Community Stories" intro="What came out of the water this week, told by the people who pulled it out.">
      <Button className={bigBtn} onClick={() => setOpen(true)}><PenLine /> Post</Button>
      <div className="mt-5 space-y-5">
        {s.stories.map((p) => (
          <article key={p.id} className="card-soft overflow-hidden">
            <div className="flex items-center gap-3 p-4 pb-3">
              <span className="grid size-10 place-items-center rounded-full bg-sea-soft text-sm font-bold">{p.author.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.author}</p><p className="text-xs text-muted-foreground">{timeAgo(p.date)}</p></div>
              {p.id === top ? <span className="flex items-center gap-1 rounded-full bg-sand px-2.5 py-1 text-[11px] font-bold text-sand-foreground"><Trophy className="size-3.5" /> Top post this week</span> : null}
            </div>
            <div className={`grid gap-0.5 ${p.before && p.after ? "grid-cols-2" : ""}`}>
              {[["Before", p.before], ["After", p.after]].map(([label, img]) => img ? (
                <div key={label} className="relative">
                  <img src={photoSrc(img) ?? ""} alt={`${label}: ${p.caption}`} loading="lazy" className={`w-full object-cover ${p.before && p.after ? "aspect-square" : "aspect-[4/3]"}`} />
                  {p.before && p.after ? <span className="absolute top-2 left-2 rounded-full bg-deep/75 px-2 py-0.5 text-[11px] font-bold text-deep-foreground">{label}</span> : null}
                </div>
              ) : null)}
            </div>
            <div className="p-4 pt-3">
              <p className="text-sm">{p.caption}</p>
              <button type="button" aria-pressed={p.liked} aria-label={p.liked ? "Unlike" : "Like"} onClick={() => setState((x) => ({ ...x, stories: x.stories.map((k) => (k.id === p.id ? { ...k, liked: !k.liked, likes: k.likes + (k.liked ? -1 : 1) } : k)) }))} className={`mt-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${p.liked ? "bg-coral/15 text-coral" : "bg-secondary"}`}>
                <Heart className="size-4" fill={p.liked ? "currentColor" : "none"} /> {p.likes}
              </button>
            </div>
          </article>
        ))}
      </div>
      {open ? <PostSheet onClose={() => setOpen(false)} /> : null}
    </SubPage>
  );
}

function PostSheet({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [caption, setCaption] = useState("");
  const [before, setBefore] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const b = useRef<HTMLInputElement>(null);
  const a = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined, set: (v: string) => void) {
    if (!file) return;
    try {
      set(await fileToDataUrl(file, 560, 0.65));
      setErr({});
    } catch (e) {
      setErr({ photo: e instanceof Error ? e.message : "That photo could not be read." });
    }
  }

  function post() {
    const e: Record<string, string> = {};
    if (caption.trim().length < 5) e["caption"] = "Write a short caption (at least 5 characters).";
    if (!after) e["photo"] = "Add at least the After photo.";
    setErr(e);
    if (Object.keys(e).length) return;
    setState((x) => ({ ...x, stories: [{ id: uid(), author: s.user?.name ?? "You", caption: caption.trim(), before, after, likes: 0, liked: false, date: new Date().toISOString() }, ...x.stories] }));
    toast.success("Story posted");
    onClose();
  }

  const slot = (label: string, value: string | null, ref: React.RefObject<HTMLInputElement | null>, set: (v: string) => void) => (
    <div>
      <input ref={ref} type="file" accept="image/*" className="hidden" data-testid={`story-${label.toLowerCase()}`} onChange={(e) => { void pick(e.target.files?.[0], set); e.target.value = ""; }} />
      <button type="button" onClick={() => ref.current?.click()} className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-3xl border-2 border-dashed border-border bg-card text-sm font-semibold">
        {value ? <img src={value} alt={`${label} photo`} className="absolute inset-0 size-full object-cover" /> : <span className="flex flex-col items-center gap-1.5 text-muted-foreground"><ImagePlus className="size-6" />{label}</span>}
      </button>
    </div>
  );

  return (
    <BottomSheet open onClose={onClose} title="New story">
      <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); post(); }}>
        <div className="grid grid-cols-2 gap-3">
          {slot("Before", before, b, setBefore)}
          {slot("After", after, a, setAfter)}
        </div>
        {err["photo"] ? <p role="alert" className="text-[13px] font-medium text-destructive">{err["photo"]}</p> : <p className="text-xs text-muted-foreground">Before is optional. After is required.</p>}
        <Field label="Caption" error={err["caption"]}>
          <textarea className={`${inputCls} h-24 resize-none py-3`} maxLength={240} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="What did you find, and where?" />
        </Field>
        <Button type="submit" className={bigBtn}>Post story</Button>
      </form>
    </BottomSheet>
  );
}
