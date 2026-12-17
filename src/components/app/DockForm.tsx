import { Scale } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { confirmWeighIn, requestDock } from "@/lib/actions";
import { pointsForWeight } from "@/lib/game";
import { DOCKS } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { BottomSheet } from "./BottomSheet";
import { Field, bigBtn, inputCls, useUI } from "./ui";

const SLOTS = ["6:00 – 8:00 am", "8:00 – 10:00 am", "10:00 am – 12:00 pm", "12:00 – 2:00 pm", "2:00 – 4:00 pm", "4:00 – 6:00 pm"];

export function DockForm() {
  const s = useStore();
  const ui = useUI();
  const pending = s.traps.filter((t) => t.mine && t.weightKg == null);
  const booked = s.dock.filter((d) => !d.done);
  const unbooked = pending.filter((t) => !booked.some((d) => d.trapId === t.id));
  const [trapId, setTrapId] = useState("");
  const [dock, setDock] = useState("");
  const [slot, setSlot] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [kg, setKg] = useState<Record<string, string>>({});
  const [kgErr, setKgErr] = useState<Record<string, string>>({});

  function book() {
    const e: Record<string, string> = {};
    if (!trapId) e["trap"] = "Choose which trap you're bringing.";
    if (!dock) e["dock"] = "Choose a dock.";
    if (!slot) e["slot"] = "Choose a time.";
    setErr(e);
    if (Object.keys(e).length) return;
    requestDock(trapId, dock, slot);
    setTrapId("");
  }

  function weigh(id: string) {
    const v = Number(kg[id]);
    if (!kg[id] || Number.isNaN(v) || v < 1 || v > 80) return setKgErr({ [id]: "Enter a weight between 1 and 80 kg." });
    setKgErr({});
    confirmWeighIn(id, Math.round(v * 10) / 10);
  }

  return (
    <BottomSheet open onClose={ui.close} title="Dock weigh-in" subtitle="Docks weigh traps from 6am to 6pm" tall>
      {booked.length ? (
        <div className="mb-6 space-y-3">
          <h3 className="text-base font-semibold">Booked</h3>
          {booked.map((d) => (
            <div key={d.id} className="card-soft p-4">
              <div className="flex items-center justify-between gap-3">
                <div><div className="font-semibold">{d.trapId}</div><div className="text-sm text-muted-foreground">{d.dock} · {d.slot}</div></div>
                <span className="rounded-full bg-sand/50 px-2.5 py-1 text-xs font-bold text-sand-foreground">Waiting</span>
              </div>
              <div className="mt-3 rounded-2xl bg-secondary/70 p-3">
                <p className="mb-2 text-xs font-semibold text-muted-foreground">Dock officer (demo): enter the scale reading to verify</p>
                <div className="flex gap-2">
                  <input aria-label={`Weight in kg for ${d.trapId}`} className={`${inputCls} h-11`} inputMode="decimal" placeholder="kg, e.g. 18" value={kg[d.trapId] ?? ""} onChange={(e) => setKg({ ...kg, [d.trapId]: e.target.value })} />
                  <Button className="h-11 shrink-0 rounded-full px-5" onClick={() => weigh(d.trapId)}><Scale /> Verify</Button>
                </div>
                {kgErr[d.trapId] ? <p role="alert" className="mt-1.5 text-[13px] font-medium text-destructive">{kgErr[d.trapId]}</p> : kg[d.trapId] && !Number.isNaN(Number(kg[d.trapId])) ? <p className="mt-1.5 text-xs text-muted-foreground">Worth {pointsForWeight(Number(kg[d.trapId]))} points at 2.5 per kg.</p> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {unbooked.length ? (
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); book(); }}>
          <h3 className="text-base font-semibold">Book a weigh-in</h3>
          <Field label="Which trap?" error={err["trap"]}>
            <select className={inputCls} value={trapId} onChange={(e) => setTrapId(e.target.value)}>
              <option value="">Choose a report</option>
              {unbooked.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.zone}</option>)}
            </select>
          </Field>
          <Field label="Dock" error={err["dock"]}>
            <select className={inputCls} value={dock} onChange={(e) => setDock(e.target.value)}>
              <option value="">Choose a dock</option>
              {DOCKS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="Time today" error={err["slot"]}>
            <select className={inputCls} value={slot} onChange={(e) => setSlot(e.target.value)}>
              <option value="">Choose a time</option>
              {SLOTS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Button type="submit" className={bigBtn}>Request weigh-in</Button>
        </form>
      ) : !booked.length ? (
        <div className="card-soft p-5 text-center">
          <p className="font-semibold">No traps waiting to be weighed</p>
          <p className="mt-1 text-sm text-muted-foreground">Report a trap first, then bring it to the dock to turn it into points.</p>
          <Button className={`${bigBtn} mt-4`} onClick={() => ui.open({ kind: "report" })}>Report a trap</Button>
        </div>
      ) : null}
    </BottomSheet>
  );
}
