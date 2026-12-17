import { useNavigate } from "@tanstack/react-router";
import { Camera, Crosshair, EyeOff, Loader2, MapPin, MonitorSmartphone, Navigation } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { submitReport } from "@/lib/actions";
import { getPosition } from "@/lib/image";
import { getState, setState, useStore } from "@/lib/store";
import type { Trap } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { PhotoPicker, type Verdict } from "./PhotoPicker";
import { Field, SuccessBurst, bigBtn, inputCls, useUI } from "./ui";

const METHODS: { id: Trap["method"]; name: string; text: string; icon: typeof Camera; expected: string }[] = [
  { id: "fishfinder", name: "Photo from fishfinder", text: "Snap the sonar screen showing the trap.", icon: MonitorSmartphone, expected: "a fishfinder, sonar or chartplotter screen showing the seabed, ideally with a trap-like object on the bottom" },
  { id: "hauled", name: "Photo of hauled trap", text: "You already pulled it up.", icon: Camera, expected: "a wire fish trap (gargoor: a dome or barrel shaped wire mesh cage), on a boat, dock, beach or underwater" },
  { id: "manual", name: "Manual GPS pin", text: "No photo, just mark the spot.", icon: MapPin, expected: "" },
];

const inRange = (lat: number, lng: number) => lat >= 22.5 && lat <= 26.5 && lng >= 51 && lng <= 56.5;

export function ReportFlow({ lat, lng }: { lat?: number | undefined; lng?: number | undefined }) {
  const s = useStore();
  const ui = useUI();
  const nav = useNavigate();
  const prefilled = lat != null && lng != null;
  // An unfinished report is kept on the phone, so closing the app or losing signal never loses it.
  const [saved] = useState(() => (prefilled ? null : getState().draft));
  const [resumed, setResumed] = useState(!!saved);
  const [step, setStep] = useState(saved?.step ?? (prefilled ? 2 : 1));
  const [method, setMethod] = useState<Trap["method"] | null>(saved?.method ?? (prefilled ? "manual" : null));
  const [photo, setPhoto] = useState<string | null>(saved?.photo ?? null);
  const [verdict, setVerdict] = useState<Verdict>(saved?.verdict ?? null);
  const [la, setLa] = useState(saved?.lat ?? (lat != null ? String(lat) : ""));
  const [ln, setLn] = useState(saved?.lng ?? (lng != null ? String(lng) : ""));
  const [anonymous, setAnonymous] = useState(saved?.anonymous ?? true);
  const [gpsNote, setGpsNote] = useState(prefilled ? "Taken from the pin you dropped on the map." : "");
  const [locating, setLocating] = useState(false);
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Trap | null>(null);

  useEffect(() => {
    if (done) return;
    const started = step > 1 || !!method || !!photo || !!notes;
    if (!started) return;
    setState((x) => ({ ...x, draft: { step, method, photo, verdict, lat: la, lng: ln, notes, anonymous, savedAt: new Date().toISOString() } }));
  }, [step, method, photo, verdict, la, ln, notes, anonymous, done]);

  function startOver() {
    setState((x) => ({ ...x, draft: null }));
    setResumed(false);
    setStep(1);
    setMethod(null);
    setPhoto(null);
    setVerdict(null);
    setLa("");
    setLn("");
    setNotes("");
    setAnonymous(true);
    setErr("");
  }
  const m = METHODS.find((x) => x.id === method);
  const needsPhoto = method !== "manual";

  async function locate() {
    setLocating(true);
    const p = await getPosition(s.settings.location);
    setLa(String(p.lat));
    setLn(String(p.lng));
    setGpsNote(p.real ? "From your phone's GPS." : "Location is off or unavailable, so we used a demo position off Mirfa. Edit it if needed.");
    setLocating(false);
  }
  useEffect(() => {
    if (step === 3 && !la && !ln) void locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function next() {
    setErr("");
    if (step === 1) {
      if (!method) return setErr("Choose how you found the trap.");
      return setStep(method === "manual" ? 3 : 2);
    }
    if (step === 2) {
      if (prefilled && !photo) return setStep(3);
      if (needsPhoto && !photo) return setErr("Add a photo to continue.");
      if (photo && !verdict) return setErr("Wait a moment while the photo is checked.");
      if (verdict?.state === "rejected") return setErr("Please use a photo that shows the trap or the sonar screen.");
      return setStep(3);
    }
    if (step === 3) {
      const a = Number(la);
      const b = Number(ln);
      if (!la || !ln || Number.isNaN(a) || Number.isNaN(b)) return setErr("Enter both latitude and longitude as numbers.");
      if (!inRange(a, b)) return setErr("That position is outside UAE waters. Check the numbers.");
      return setStep(4);
    }
    if (step === 4) {
      if (notes.length > 300) return setErr("Keep notes under 300 characters.");
      const t = submitReport({ method: method ?? "manual", photo, lat: Number(la), lng: Number(ln), notes: notes.trim(), aiNote: verdict ? `${verdict.state}: ${verdict.note}` : null, anonymous });
      setState((x) => ({ ...x, draft: null }));
      setDone(t);
    }
  }

  const back = () => {
    setErr("");
    setStep(step === 3 && method === "manual" && !prefilled ? 1 : step - 1);
  };

  return (
    <BottomSheet open onClose={ui.close} title={done ? "Report sent" : "Report a trap"} subtitle={done ? undefined : `Step ${step} of 4`} tall>
      {done ? (
        <div>
          <SuccessBurst
            title="Report logged"
            text={done.queued ? "Saved on your phone. It sends by itself when you're back in signal." : `${done.anonymous ? "Your name is hidden from other people. " : ""}Points pending dock weigh-in.`}
          />
          <div className="card-soft grid grid-cols-2 gap-3 p-4 text-sm">
            <div><div className="text-xs text-muted-foreground">Report ID</div><div className="font-semibold">{done.id}</div></div>
            <div><div className="text-xs text-muted-foreground">Area</div><div className="font-semibold">{done.zone}</div></div>
            <div><div className="text-xs text-muted-foreground">Position</div><div className="font-semibold">{done.lat}, {done.lng}</div></div>
            <div><div className="text-xs text-muted-foreground">Status</div><div className="font-semibold text-coral">{done.status}</div></div>
          </div>
          <div className="mt-5 space-y-2.5">
            <Button className={bigBtn} onClick={() => { ui.close(); void nav({ to: "/map" }); }}>See it on the map</Button>
            <Button variant="secondary" className={bigBtn} onClick={() => ui.open({ kind: "dock" })}>Request dock weigh-in</Button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-full flex-col">
          {resumed ? (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-sand/40 px-3.5 py-2.5 text-sm">
              <span>We kept your unfinished report.</span>
              <button type="button" className="shrink-0 font-semibold text-sea" onClick={startOver}>Start over</button>
            </div>
          ) : null}
          <div className="mb-5 flex gap-1.5" aria-hidden>
            {[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-coral" : "bg-border"}`} />)}
          </div>

          {step === 1 ? (
            <div role="radiogroup" aria-label="How did you find it?" className="space-y-3">
              {METHODS.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={method === x.id} onClick={() => { setMethod(x.id); setErr(""); }} className={`flex w-full items-center gap-4 rounded-3xl border-2 p-4 text-left ${method === x.id ? "border-primary bg-sea-soft" : "border-border bg-card"}`}>
                  <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${method === x.id ? "bg-primary text-primary-foreground" : "bg-secondary"}`}><x.icon className="size-6" /></span>
                  <span><span className="block font-semibold">{x.name}</span><span className="block text-sm text-muted-foreground">{x.text}</span></span>
                </button>
              ))}
            </div>
          ) : null}

          {step === 2 ? (
            <div>
              <p className="mb-3 text-sm text-muted-foreground">{prefilled ? "Add a photo if you have one. It is checked automatically." : `${m?.text ?? ""} The photo is checked automatically before it is sent.`}</p>
              <PhotoPicker value={photo} onChange={setPhoto} verdict={verdict} onVerdict={(v) => { setVerdict(v); setErr(""); }} expected={m?.expected || "a wire fish trap or a sonar screen showing one"} />
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude"><input className={inputCls} inputMode="decimal" value={la} onChange={(e) => setLa(e.target.value)} placeholder="24.1900" /></Field>
                <Field label="Longitude"><input className={inputCls} inputMode="decimal" value={ln} onChange={(e) => setLn(e.target.value)} placeholder="53.4600" /></Field>
              </div>
              <Button type="button" variant="secondary" className={bigBtn} onClick={() => void locate()} disabled={locating}>
                {locating ? <><Loader2 className="animate-spin" /> Finding you…</> : <><Navigation /> Use my GPS position</>}
              </Button>
              {gpsNote ? <p className="flex items-start gap-2 text-xs text-muted-foreground"><Crosshair className="mt-0.5 size-3.5 shrink-0" />{gpsNote}</p> : null}
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <Field label="Notes (optional)" hint={`${notes.length}/300`}>
                <textarea className={`${inputCls} h-28 resize-none py-3`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Depth, rope still attached, anything trapped inside…" />
              </Field>
              <label className="card-soft flex items-center gap-3 p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-sea-soft text-sea"><EyeOff className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Report anonymously</span>
                  <span className="block text-sm text-muted-foreground">{anonymous ? "Nobody else sees your name on this report. You still get the points." : "Your name will show on this report."}</span>
                </span>
                <Switch checked={anonymous} onCheckedChange={setAnonymous} aria-label="Report anonymously" />
              </label>
              <div className="card-soft flex items-center gap-3 p-3 text-sm">
                {photo ? <img src={photo} alt="" className="size-14 rounded-xl object-cover" /> : <span className="grid size-14 place-items-center rounded-xl bg-secondary"><MapPin className="size-5" /></span>}
                <div className="min-w-0"><div className="font-semibold">{m?.name}</div><div className="text-muted-foreground">{la}, {ln}</div></div>
              </div>
            </div>
          ) : null}

          {err ? <p role="alert" className="mt-3 text-[13px] font-medium text-destructive">{err}</p> : null}

          <div className="mt-auto flex gap-3 pt-6">
            {step > 1 && !(prefilled && step === 2) ? <Button variant="secondary" className="h-12 flex-1 rounded-full" onClick={back}>Back</Button> : null}
            <Button className="h-12 flex-[2] rounded-full text-[15px] font-semibold" onClick={next}>{step === 4 ? "Submit report" : step === 2 && prefilled && !photo ? "Skip photo" : "Continue"}</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
