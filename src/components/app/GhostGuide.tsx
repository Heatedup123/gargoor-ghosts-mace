import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Phone, Plus, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { resolveAiConfig } from "@/lib/ai-config";
import { guideReply } from "@/lib/ai.functions";
import { available, dailyChallenges, myRank, userStats, weather, zoneStats } from "@/lib/game";
import { EAD_HOTLINE, GUIDE_FAQ } from "@/lib/seed";
import { setState, useStore } from "@/lib/store";
import type { AppState, ChatMsg } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { useUI } from "./ui";

const SUGGESTIONS = ["How do I earn points?", "Report injured turtle", "Top traps near me", "What's the prize this month?"];

const ACTION_LABEL: Record<string, string> = {
  report: "Open Report",
  map: "Open the map",
  wildlife: "Log a sighting",
  dock: "Book dock weigh-in",
  challenges: "See challenges",
  leaderboard: "See leaderboard",
  profile: "Open profile",
  volunteer: "Volunteering",
  amnesty: "Amnesty bins",
  hotline: "Call EAD Hotline",
};

function context(s: AppState): string {
  const st = userStats(s);
  const w = weather();
  const zones = zoneStats(s.traps).map((z) => `${z.zone} ${z.count}`).join(", ");
  return [
    `Name: ${s.user?.name}; role: ${s.user?.role}`,
    `Lifetime points: ${s.points}; available to redeem: ${available(s)}; monthly rank: #${myRank(s)}; streak: ${s.streak} days`,
    `Traps reported: ${st.reported}; verified: ${st.verified}; waiting for weigh-in: ${st.pending}; kg hauled: ${st.kg}; CO2e saved: ${st.co2} kg; volunteering hours: ${st.hours}`,
    `WhatsApp linked: ${s.user?.whatsapp ? "yes" : "no"}; Ghost-Free sticker: ${s.sticker}; crew members: ${s.crew.length}`,
    `Ghost traps still on the seabed by zone: ${zones}`,
    `Today's challenges: ${dailyChallenges().map((c) => `${c.title} (+${c.points})`).join("; ")}`,
    `Today's quiz done: ${s.quiz?.date ? "yes" : "no"}`,
    `Weather: wind ${w.wind} kt, waves ${w.waves} m, ${w.shamal ? "SHAMAL WARNING" : "no warnings"}, safe to haul: ${w.safe ? "yes" : "no"}; high tide Mirfa ${w.mirfa.high}, Dalma ${w.dalma.high}`,
  ].join("\n");
}

function localAnswer(q: string): { text: string; actions: string[] } | null {
  const t = q.toLowerCase();
  let best: (typeof GUIDE_FAQ)[number] | null = null;
  let score = 0;
  for (const f of GUIDE_FAQ) {
    const n = f.keys.filter((k) => t.includes(k)).length;
    if (n > score) {
      score = n;
      best = f;
    }
  }
  return best ? { text: best.a, actions: best.actions ?? [] } : null;
}

function parse(raw: string): { text: string; actions: string[] } {
  const m = raw.match(/\n?ACTIONS:\s*(.*)\s*$/i);
  const text = (m ? raw.slice(0, m.index) : raw).trim();
  const actions = (m?.[1] ?? "").split(",").map((x) => x.trim().toLowerCase()).filter((x) => x in ACTION_LABEL).slice(0, 2);
  return { text, actions };
}

export function GhostGuide() {
  const s = useStore();
  const ui = useUI();
  const nav = useNavigate();
  const ask = useServerFn(guideReply);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [s.chat.length, busy]);

  const push = (m: ChatMsg) => setState((x) => ({ ...x, chat: [...x.chat, m].slice(-60) }));

  async function send(q: string) {
    const msg = q.trim();
    if (!msg || busy) return;
    setText("");
    const history = [...s.chat, { role: "user" as const, text: msg, actions: [] }];
    push({ role: "user", text: msg, actions: [] });
    setBusy(true);
    let reply: { text: string; actions: string[] } | null = null;
    const config = resolveAiConfig(s.ai);
    if (navigator.onLine && config) {
      try {
        const r = await ask({ data: { history: history.slice(-12).map((m) => ({ role: m.role, text: m.text.slice(0, 2000) })), context: context(s), config } });
        if (r.ok) reply = parse(r.data);
      } catch {
        reply = null;
      }
    }
    reply ??= localAnswer(msg) ?? {
      text: !navigator.onLine
        ? "You're offline, so I can only answer the basics right now: reporting traps, points, prizes, wildlife and weigh-ins."
        : !config
          ? "Your custom AI key needs to be entered again in Profile → AI model & API key. Until then, I can answer the basics here."
          : "I couldn't reach my full brain just now, so I can only answer the basics: reporting traps, points, prizes, wildlife, weigh-ins and volunteering. Try again in a moment.",
      actions: [],
    };
    push({ role: "assistant", text: reply.text, actions: reply.actions });
    setBusy(false);
  }

  function act(key: string) {
    if (key === "hotline") {
      window.location.href = `tel:${EAD_HOTLINE}`;
      return;
    }
    if (key === "report" || key === "wildlife" || key === "dock") return ui.open({ kind: key });
    ui.close();
    if (key === "map") void nav({ to: "/map" });
    if (key === "challenges") void nav({ to: "/challenges", search: { tab: "eco" } });
    if (key === "leaderboard") void nav({ to: "/challenges", search: { tab: "board" } });
    if (key === "profile") void nav({ to: "/profile" });
    if (key === "volunteer") void nav({ to: "/volunteer" });
    if (key === "amnesty") void nav({ to: "/amnesty" });
  }

  return (
    <BottomSheet open onClose={ui.close} title="Ghost Guide" subtitle="Ask anything about traps, points or sea life" tall>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-3" aria-live="polite">
          {s.chat.length === 0 ? (
            <div className="rounded-3xl rounded-tl-md bg-secondary p-4 text-sm">
              Ahlan, {s.user?.name.split(" ")[0]}! I know your points, the map and today's weather. Ask me in any language.
            </div>
          ) : null}
          {s.chat.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
              <div className={`max-w-[86%] rounded-3xl px-4 py-2.5 text-sm ${m.role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-tl-md bg-secondary"}`}>
                {m.role === "assistant" ? (
                  <div className="space-y-2 [&_li]:ml-4 [&_ol]:list-decimal [&_ul]:list-disc"><ReactMarkdown>{m.text}</ReactMarkdown></div>
                ) : m.text}
              </div>
              {m.actions.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.actions.map((a) => (
                    <button key={a} type="button" onClick={() => act(a)} className="rounded-full border border-primary/40 bg-card px-3 py-1.5 text-xs font-semibold text-primary">{ACTION_LABEL[a]}</button>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
          {busy ? (
            <div className="flex w-16 justify-center gap-1.5 rounded-3xl rounded-tl-md bg-secondary px-4 py-3.5" aria-label="Ghost Guide is typing">
              {[0, 1, 2].map((i) => <span key={i} className="size-2 rounded-full bg-muted-foreground animate-dot" style={{ animationDelay: `${i * 0.18}s` }} />)}
            </div>
          ) : null}
          <div ref={end} />
        </div>

        <div className="shrink-0 border-t pt-3">
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-2.5">
            {SUGGESTIONS.map((q) => (
              <button key={q} type="button" onClick={() => void send(q)} disabled={busy} className="shrink-0 rounded-full bg-sea-soft px-3 py-1.5 text-xs font-semibold">{q}</button>
            ))}
          </div>
          <div className="mb-2.5 flex gap-2">
            <button type="button" onClick={() => act("report")} className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-coral py-2 text-xs font-bold text-coral-foreground"><Plus className="size-3.5" /> Open Report</button>
            <button type="button" onClick={() => act("hotline")} className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-coral/50 py-2 text-xs font-bold text-coral"><Phone className="size-3.5" /> Call EAD Hotline</button>
            {s.chat.length ? <button type="button" aria-label="Clear chat" onClick={() => setState((x) => ({ ...x, chat: [] }))} className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary"><Trash2 className="size-4" /></button> : null}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            <input aria-label="Message Ghost Guide" className="h-12 min-w-0 flex-1 rounded-full border border-input bg-card px-4 text-[15px] outline-hidden focus:border-ring focus:ring-3 focus:ring-ring/25" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Ghost Guide…" maxLength={500} />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"><Send className="size-5" /></button>
          </form>
        </div>
      </div>
    </BottomSheet>
  );
}
