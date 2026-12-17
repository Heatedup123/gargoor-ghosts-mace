import { useServerFn } from "@tanstack/react-start";
import { Camera, CheckCircle2, ImagePlus, Loader2, ShieldAlert, ShieldQuestion, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { resolveAiConfig } from "@/lib/ai-config";
import { verifyPhoto } from "@/lib/ai.functions";
import { fileToDataUrl } from "@/lib/image";
import { getState } from "@/lib/store";

export type Verdict = { state: "ok" | "rejected" | "unchecked"; note: string } | null;

/**
 * Photo input with a live preview and an AI check of what the photo shows.
 * "unchecked" means the check could not run (offline or service down): the photo is kept for manual review.
 */
export function PhotoPicker({
  value,
  onChange,
  expected,
  verdict,
  onVerdict,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  expected: string;
  verdict: Verdict;
  onVerdict: (v: Verdict) => void;
}) {
  const check = useServerFn(verifyPhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    onVerdict(null);
    let data: string;
    try {
      data = await fileToDataUrl(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo could not be read.");
      return;
    }
    onChange(data);
    if (!navigator.onLine) {
      onVerdict({ state: "unchecked", note: "You're offline, so this photo will be checked when you reconnect." });
      return;
    }
    const config = resolveAiConfig(getState().ai);
    if (!config) {
      onVerdict({ state: "unchecked", note: "Your custom AI key needs to be entered again in Profile → AI model & API key. The photo is saved for a manual check." });
      return;
    }
    setBusy(true);
    try {
      const r = await check({ data: { image: data, expected, config } });
      if (!r.ok) onVerdict({ state: "unchecked", note: `${r.error} The photo is saved for a manual check.` });
      else if (r.data.matches && r.data.confidence >= 55) onVerdict({ state: "ok", note: `${r.data.seen} (${r.data.confidence}% sure)` });
      else onVerdict({ state: "rejected", note: `${r.data.reason} We see: ${r.data.seen}.` });
    } catch {
      onVerdict({ state: "unchecked", note: "The photo check could not run. The photo is saved for a manual check." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" data-testid="photo-camera" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={lib} type="file" accept="image/*" className="hidden" data-testid="photo-library" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      {value ? (
        <div className="overflow-hidden rounded-3xl border bg-card">
          <div className="relative">
            <img src={value} alt="Your photo" className="aspect-[4/3] w-full object-cover" />
            <button type="button" aria-label="Remove photo" onClick={() => { onChange(null); onVerdict(null); }} className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-background/90 text-foreground shadow">
              <Trash2 className="size-4" />
            </button>
          </div>
          <div className="p-3.5" aria-live="polite">
            {busy ? (
              <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Checking what's in the photo…</p>
            ) : verdict?.state === "ok" ? (
              <p className="flex items-start gap-2 text-sm font-medium text-palm"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><span><b>Photo verified.</b> <span className="text-foreground/80">{verdict.note}</span></span></p>
            ) : verdict?.state === "rejected" ? (
              <p className="flex items-start gap-2 text-sm font-medium text-destructive"><ShieldAlert className="mt-0.5 size-4 shrink-0" /><span><b>This doesn't look right.</b> <span className="text-foreground/80">{verdict.note}</span> Try another photo.</span></p>
            ) : verdict?.state === "unchecked" ? (
              <p className="flex items-start gap-2 text-sm font-medium text-sand-foreground"><ShieldQuestion className="mt-0.5 size-4 shrink-0" /><span>{verdict.note}</span></p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => cam.current?.click()} className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-sea/50 bg-sea-soft/60 px-3 py-7 text-sm font-semibold">
            <Camera className="size-7 text-sea" /> Take photo
          </button>
          <button type="button" onClick={() => lib.current?.click()} className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-border bg-card px-3 py-7 text-sm font-semibold">
            <ImagePlus className="size-7 text-muted-foreground" /> From gallery
          </button>
        </div>
      )}
      {error ? <p role="alert" className="mt-2 text-[13px] font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
