import { Loader2, Minus, Navigation, Phone, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { logSighting } from "@/lib/actions";
import { SIGHTING_POINTS } from "@/lib/game";
import { getPosition } from "@/lib/image";
import { EAD_HOTLINE } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { Species } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { PhotoPicker, type Verdict } from "./PhotoPicker";
import { SuccessBurst, bigBtn, useUI } from "./ui";

const SPECIES: { id: Species; name: string; emoji: string; endangered: boolean }[] = [
  { id: "dugong", name: "Dugong", emoji: "🦭", endangered: true },
  { id: "turtle", name: "Turtle", emoji: "🐢", endangered: true },
  { id: "dolphin", name: "Dolphin", emoji: "🐬", endangered: false },
  { id: "other", name: "Other", emoji: "🐟", endangered: false },
];

export function HotlineButton() {
  return (
    <a href={`tel:${EAD_HOTLINE}`} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-coral text-[15px] font-semibold text-coral-foreground">
      <Phone className="size-4" /> Call environment hotline 800 555
    </a>
  );
}

export function WildlifeForm() {
  const s = useStore();
  const ui = useUI();
  const [species, setSpecies] = useState<Species | null>(null);
  const [count, setCount] = useState(1);
  const [photo, setPhoto] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number; real: boolean } | null>(null);
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const sp = SPECIES.find((x) => x.id === species);

  async function locate() {
    setLocating(true);
    setPos(await getPosition(s.settings.location));
    setLocating(false);
  }

  function submit() {
    if (!species) return setErr("Choose which animal you saw.");
    if (!pos) return setErr("Add your position so rangers know where.");
    if (photo && !verdict) return setErr("Wait a moment while the photo is checked.");
    if (verdict?.state === "rejected") return setErr("That photo doesn't seem to show the animal. Remove it or try another.");
    logSighting({ species, count, lat: pos.lat, lng: pos.lng, photo });
    setDone(true);
  }

  return (
    <BottomSheet open onClose={ui.close} title="Log a wildlife sighting" subtitle={done ? undefined : `Earn ${SIGHTING_POINTS} points and help rangers track them`} tall>
      {done ? (
        <div>
          <SuccessBurst title="Sighting saved" text={`+${SIGHTING_POINTS} points. It now shows on the map under Trap pins.`} />
          {sp?.endangered ? (
            <div className="mb-3 rounded-3xl border border-coral/40 bg-coral/10 p-4">
              <p className="mb-3 text-sm"><b>{sp.name}s are protected.</b> If the animal is injured, tangled or stranded, call now. Keep it shaded and damp and don't push it back to sea.</p>
              <HotlineButton />
            </div>
          ) : null}
          <Button variant="secondary" className={bigBtn} onClick={ui.close}>Done</Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <span className="mb-2 block text-[13px] font-semibold">What did you see?</span>
            <div role="radiogroup" aria-label="Species" className="grid grid-cols-4 gap-2">
              {SPECIES.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={species === x.id} onClick={() => { setSpecies(x.id); setErr(""); setPhoto(null); setVerdict(null); }} className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-3 text-xs font-semibold ${species === x.id ? "border-primary bg-sea-soft" : "border-border bg-card"}`}>
                  <span className="text-2xl" aria-hidden>{x.emoji}</span>{x.name}
                </button>
              ))}
            </div>
          </div>
          {sp?.endangered ? (
            <div className="rounded-3xl border border-coral/40 bg-coral/10 p-4">
              <p className="mb-3 text-sm">Is it injured or tangled? Don't wait for the form.</p>
              <HotlineButton />
            </div>
          ) : null}
          <div>
            <span className="mb-2 block text-[13px] font-semibold">How many?</span>
            <div className="flex items-center gap-4">
              <button type="button" aria-label="Fewer" onClick={() => setCount(Math.max(1, count - 1))} className="grid size-11 place-items-center rounded-full bg-secondary"><Minus className="size-4" /></button>
              <span className="w-10 text-center font-display text-3xl font-semibold" aria-live="polite">{count}</span>
              <button type="button" aria-label="More" onClick={() => setCount(Math.min(50, count + 1))} className="grid size-11 place-items-center rounded-full bg-secondary"><Plus className="size-4" /></button>
            </div>
          </div>
          <div>
            <span className="mb-2 block text-[13px] font-semibold">Photo (optional)</span>
            <PhotoPicker value={photo} onChange={setPhoto} verdict={verdict} onVerdict={setVerdict} expected={species && species !== "other" ? `a ${species} in or near the sea` : "a marine animal or seabird in the wild"} />
          </div>
          <div>
            <span className="mb-2 block text-[13px] font-semibold">Where?</span>
            {pos ? <p className="mb-2 text-sm">{pos.lat}, {pos.lng} <span className="text-muted-foreground">{pos.real ? "(phone GPS)" : "(demo position off Mirfa)"}</span></p> : null}
            <Button type="button" variant="secondary" className={bigBtn} onClick={() => void locate()} disabled={locating}>
              {locating ? <><Loader2 className="animate-spin" /> Finding you…</> : <><Navigation /> {pos ? "Update position" : "Use my GPS position"}</>}
            </Button>
          </div>
          {err ? <p role="alert" className="text-[13px] font-medium text-destructive">{err}</p> : null}
          <Button className={bigBtn} onClick={submit}>Save sighting</Button>
        </div>
      )}
    </BottomSheet>
  );
}
