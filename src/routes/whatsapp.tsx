import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Bot, Camera, CheckCheck, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { confirmWeighIn, submitReport } from "@/lib/actions";
import { resolveAiConfig } from "@/lib/ai-config";
import { guideReply, verifyPhoto } from "@/lib/ai.functions";
import { available, myRank } from "@/lib/game";
import { fileToDataUrl, getPosition } from "@/lib/image";
import { photoSrc } from "@/lib/photos";
import { PRIZES } from "@/lib/seed";
import { getState, pushWa, setState, useStore } from "@/lib/store";

export const Route = createFileRoute("/whatsapp")({
  head: () => ({
    meta: [
      { title: "WhatsApp bot preview — Gargoor Ghosts" },
      { name: "description", content: "See how reporting a ghost trap works over WhatsApp: send a photo, get a report ID, and receive your weigh-in result." },
      { property: "og:title", content: "WhatsApp bot preview — Gargoor Ghosts" },
      { property: "og:description", content: "See how reporting a ghost trap works over WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WhatsAppPage,
});

const MENU = "*MENU*\nSend a photo — report a trap\nPOINTS — your balance and rank\nPRIZE — this month's prize\nREPORT — how to report\nHELP — talk to the team";

/** Instant commands stay deterministic; every other message goes to Ghost Guide. */
function commandReply(text: string): string | null {
  const s = getState();
  const t = text.trim().toUpperCase();
  if (t === "MENU" || t === "HI" || t === "HELLO" || t === "SALAM") return MENU;
  if (t === "POINTS") return `You have *${s.points.toLocaleString()}* points (${available(s).toLocaleString()} ready to redeem). You're #${myRank(s)} on the monthly leaderboard.`;
  if (t === "PRIZE") return `This month's winner gets a *${PRIZES.monthly}*. Quarter: ${PRIZES.quarterly}. Year: ${PRIZES.yearly}.`;
  if (t === "REPORT") return "Send me a photo of your fishfinder screen or of the hauled trap. I'll take your GPS and reply with a report ID.";
  if (t === "HELP") return "Dock hours are 6am–6pm. For injured wildlife call 800 555. For anything else, reply here and a team member will answer.";
  return null;
}

function botReply(text: string): string {
  return commandReply(text) ?? "Sorry, I couldn't reach the smart bot just now. Send *MENU* for instant commands, or try your question again shortly.";
}

function withoutActions(raw: string): string {
  return raw.replace(/\n?ACTIONS:\s*.*\s*$/i, "").trim();
}

function WhatsAppPage() {
  const s = useStore();
  const ask = useServerFn(guideReply);
  const check = useServerFn(verifyPhoto);
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pendingMine = s.traps.find((t) => t.mine && t.weightKg == null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [s.wa.length, thinking]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

  async function smartReply(msg: string) {
    setThinking(true);
    const current = getState();
    const config = resolveAiConfig(current.ai);
    let reply: string | null = null;
    if (navigator.onLine && config) {
      const history = current.wa.filter((m) => m.text.trim()).slice(-12).map((m) => ({
        role: m.from === "me" ? "user" as const : "assistant" as const,
        text: m.text.slice(0, 2000),
      }));
      const context = [
        "Channel: WhatsApp demo. Reply like a concise WhatsApp message, not an app screen. Use *bold* sparingly.",
        `Name: ${current.user?.name}; lifetime points: ${current.points}; available: ${available(current)}; monthly rank: #${myRank(current)}`,
        `Own reports: ${current.traps.filter((t) => t.mine).length}; waiting for weigh-in: ${current.traps.filter((t) => t.mine && t.weightKg == null).length}`,
        "WhatsApp commands: MENU, POINTS, PRIZE, REPORT, HELP. Users can also send a trap photo and receive a report ID.",
      ].join("\n");
      try {
        const r = await ask({ data: { history, context, config } });
        if (r.ok) reply = withoutActions(r.data);
      } catch {
        reply = null;
      }
    }
    reply ??= !config && current.ai.provider !== "builtin"
      ? "Your custom AI key needs to be entered again in Profile → AI model & API key. Send *MENU* for instant commands meanwhile."
      : botReply(msg);
    pushWa({ from: "bot", text: reply, image: null });
    setThinking(false);
  }

  function send(raw: string) {
    const msg = raw.trim();
    if (!msg || thinking) return;
    setText("");
    pushWa({ from: "me", text: msg, image: null });
    const command = commandReply(msg);
    if (command) later(700, () => pushWa({ from: "bot", text: command, image: null }));
    else later(700, () => { void smartReply(msg); });
  }

  async function sendPhoto(f: File | undefined) {
    if (!f) return;
    let img: string;
    try {
      img = await fileToDataUrl(f, 560, 0.65);
    } catch {
      pushWa({ from: "bot", text: "I couldn't open that file. Please send a photo.", image: null });
      return;
    }
    pushWa({ from: "me", text: "", image: img });
    later(600, () => pushWa({ from: "bot", text: "Got it! Checking the photo…", image: null }));
    later(1800, async () => {
      let aiNote: string | null = null;
      const config = resolveAiConfig(getState().ai);
      if (navigator.onLine && config) {
        try {
          const r = await check({ data: { image: img, expected: "a fishfinder or sonar screen showing an underwater ghost trap, or a hauled wire fish trap (gargoor)", config } });
          if (r.ok && (!r.data.matches || r.data.confidence < 55)) {
            pushWa({ from: "bot", text: `This doesn't look like a trap or fishfinder screen. ${r.data.reason} Please send another photo.`, image: null });
            return;
          }
          if (r.ok) {
            aiNote = `${r.data.seen} (${r.data.confidence}% sure)`;
            pushWa({ from: "bot", text: `Photo verified: ${r.data.seen}. Sending GPS…`, image: null });
          } else {
            pushWa({ from: "bot", text: `${r.error} The photo is saved for a manual check.`, image: null });
          }
        } catch {
          pushWa({ from: "bot", text: "The photo check could not run. The photo is saved for a manual check.", image: null });
        }
      } else if (!config && navigator.onLine) {
        pushWa({ from: "bot", text: "Your custom AI key needs to be entered again. This photo is saved for a manual check.", image: null });
      }
      const p = await getPosition(getState().settings.location);
      // submitReport adds the trap to the map and posts the report ID message to this thread.
      submitReport({ method: "hauled", photo: img, lat: p.lat, lng: p.lng, notes: "Reported by WhatsApp", aiNote });
    });
  }

  const bold = (t: string) => t.split(/(\*[^*]+\*)/g).map((part, i) => (part.startsWith("*") && part.endsWith("*") ? <b key={i}>{part.slice(1, -1)}</b> : part));

  return (
    <div className="-mb-28 flex h-[calc(100dvh-3.6rem)] flex-col">
      <div className="flex items-center gap-3 bg-deep px-3 py-2.5 text-deep-foreground">
        <Link to="/profile" aria-label="Back to profile"><ArrowLeft className="size-5" /></Link>
        <span className="grid size-10 place-items-center rounded-full bg-whatsapp font-bold text-primary-foreground">GG</span>
        <div className="min-w-0 flex-1"><h1 className="truncate font-sans text-[15px] font-bold">Gargoor Ghosts Bot</h1><p className="flex items-center gap-1 text-xs opacity-80"><Bot className="size-3.5" /> Smart Ghost Guide replies · online</p></div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-secondary/60 px-3 py-3" aria-live="polite">
        <p className="mx-auto w-fit rounded-full bg-card px-3 py-1 text-center text-[11px] text-muted-foreground shadow-xs">Demo only: commands are instant; other questions use your selected AI. No real WhatsApp messages are sent.</p>
        {s.wa.map((m, i) => (
          <div key={i} className={`flex ${m.from === "me" ? "justify-end" : ""}`}>
            <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-xs ${m.from === "me" ? "rounded-tr-sm bg-whatsapp/25" : "rounded-tl-sm bg-card"}`}>
              {m.image ? <img src={photoSrc(m.image) ?? ""} alt="Photo sent to the bot" loading="lazy" className="mb-1 aspect-[4/3] w-56 max-w-full rounded-xl object-cover" /> : null}
              {m.text ? <p className="whitespace-pre-line">{bold(m.text)}</p> : null}
              <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">{m.time}{m.from === "me" ? <CheckCheck className="size-3.5 text-sea" /> : null}</p>
            </div>
          </div>
        ))}
        {thinking ? <p className="flex w-fit items-center gap-2 rounded-2xl rounded-tl-sm bg-card px-3 py-2 text-sm text-muted-foreground shadow-xs" role="status"><Bot className="size-4 animate-pulse text-whatsapp" /> Smart bot is thinking…</p> : null}
        <div ref={end} />
      </div>

      <div className="border-t bg-background px-3 pt-2 pb-24">
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-2">
          {["MENU", "POINTS", "PRIZE", "REPORT", "HELP"].map((c) => (
            <button key={c} type="button" onClick={() => send(c)} className="shrink-0 rounded-full border border-whatsapp/50 px-3 py-1.5 text-xs font-bold text-whatsapp">{c}</button>
          ))}
          {pendingMine ? (
            <button type="button" onClick={() => { const kg = 10 + Math.round(Math.random() * 14); confirmWeighIn(pendingMine.id, kg); }} className="shrink-0 rounded-full bg-sand px-3 py-1.5 text-xs font-bold text-sand-foreground">Simulate dock weigh-in</button>
          ) : null}
          {s.wa.length ? <button type="button" onClick={() => setState((x) => ({ ...x, wa: [] }))} className="shrink-0 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold">Clear chat</button> : null}
        </div>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input ref={file} type="file" accept="image/*" className="hidden" data-testid="wa-photo" onChange={(e) => { void sendPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" aria-label="Send a photo" onClick={() => file.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary"><Camera className="size-5" /></button>
          <input aria-label="Message" className="h-11 min-w-0 flex-1 rounded-full border border-input bg-card px-4 text-[15px] outline-hidden focus:border-ring" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type MENU, POINTS, PRIZE…" />
          <button type="submit" aria-label="Send" disabled={!text.trim() || thinking} className="grid size-11 shrink-0 place-items-center rounded-full bg-whatsapp text-primary-foreground disabled:opacity-40"><Send className="size-5" /></button>
        </form>
      </div>
    </div>
  );
}
