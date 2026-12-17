import { Link, useLocation } from "@tanstack/react-router";
import { CloudUpload, Home, Map as MapIcon, MessageCircle, Plus, Trophy, Type, User, WifiOff } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { syncQueued } from "@/lib/actions";
import { initStore, setState, useApp } from "@/lib/store";
import { applyLang } from "@/lib/i18n";
import { setupOffline } from "@/lib/pwa";
import { startSync } from "@/lib/sync";
import { DockForm } from "./DockForm";
import { GhostGuide } from "./GhostGuide";
import { Login, Onboarding } from "./Login";
import { Logo, LogoMark } from "./Logo";
import { ReportFlow } from "./ReportFlow";
import { UICtx, type Sheet } from "./ui";
import { WildlifeForm } from "./WildlifeForm";

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const up = () => setOnline(navigator.onLine);
    up();
    window.addEventListener("online", up);
    window.addEventListener("offline", up);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", up);
    };
  }, []);
  return online;
}

const TABS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/map", label: "Map", icon: MapIcon },
  { to: "/challenges", label: "Challenges", icon: Trophy },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const s = useApp();
  const online = useOnline();
  const path = useLocation({ select: (l) => l.pathname });
  const [sheet, setSheet] = useState<Sheet>(null);
  const ui = useMemo(() => ({ sheet, open: setSheet, close: () => setSheet(null) }), [sheet]);

  useEffect(() => {
    initStore();
    void setupOffline();
    return startSync();
  }, []);
  const easy = s?.easy;
  useEffect(() => {
    if (easy != null) document.documentElement.classList.toggle("easy", easy);
  }, [easy]);
  const theme = s?.theme;
  useEffect(() => {
    if (theme) document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  const lang = s?.lang;
  useEffect(() => {
    if (lang) applyLang(lang);
  }, [lang]);
  useEffect(() => {
    if (online && s?.user) syncQueued();
  }, [online, s?.user]);

  if (!s) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="size-16 animate-pulse" />
          <p className="font-display text-lg font-semibold">Gargoor Ghosts</p>
        </div>
      </div>
    );
  }
  // The password-reset page must open for someone who is signed out.
  if (path === "/reset-password") return <>{children}</>;
  if (!s.user) return <Login />;
  if (s.onboarding === "sync") {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="size-16 animate-pulse" />
          <p className="text-sm text-muted-foreground">Loading your account…</p>
        </div>
      </div>
    );
  }
  if (s.onboarding !== "done") return <Onboarding />;
  const waiting = s.outbox.length;

  const tab = (t: (typeof TABS)[number]) => {
    const active = t.to === "/" ? path === "/" : path.startsWith(t.to);
    return (
      <Link key={t.to} to={t.to} aria-current={active ? "page" : undefined} className={`flex flex-col items-center gap-1 py-2 text-xs font-semibold ${active ? "text-primary" : "text-muted-foreground"}`}>
        <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? "bg-sea-soft" : ""}`}><t.icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} /></span>
        {t.label}
      </Link>
    );
  };

  return (
    <UICtx.Provider value={ui}>
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background shadow-xl">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b bg-background/90 px-4 py-2.5 backdrop-blur-md">
          <Link to="/" aria-label="Gargoor Ghosts home"><Logo /></Link>
          <div className="flex items-center gap-1.5">
            {s.user.whatsapp ? (
              <Link to="/whatsapp" className="flex items-center gap-1 rounded-full bg-whatsapp/15 px-2.5 py-1.5 text-[11px] font-bold text-whatsapp" aria-label="WhatsApp linked">
                <MessageCircle className="size-3.5" /> Linked
              </Link>
            ) : null}
            <button type="button" aria-pressed={s.easy} onClick={() => setState((x) => ({ ...x, easy: !x.easy }))} className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold ${s.easy ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
              <Type className="size-4" /> Simple view
            </button>
          </div>
        </header>

        {!online ? (
          <div role="status" className="flex items-center gap-2 bg-coral px-4 py-2 text-[13px] font-semibold text-coral-foreground">
            <WifiOff className="size-4 shrink-0" /> No signal. Keep reporting: {waiting ? `${waiting} saved on this phone, ` : "everything is saved on this phone and "}sent when you're back on shore.
          </div>
        ) : waiting ? (
          <div role="status" className="flex items-center gap-2 bg-sand px-4 py-2 text-[13px] font-semibold text-sand-foreground">
            <CloudUpload className="size-4 shrink-0" /> Sending {waiting} saved item{waiting > 1 ? "s" : ""}…
          </div>
        ) : null}

        <main className="flex-1 pb-28">{children}</main>

        {path !== "/whatsapp" ? (
          <div className="pointer-events-none fixed inset-x-0 bottom-[5.75rem] z-30 mx-auto flex w-full max-w-md justify-end pe-4">
            <button type="button" onClick={() => setSheet({ kind: "guide" })} aria-label="Open Ghost Guide chat" className="pointer-events-auto grid size-14 place-items-center rounded-full bg-sand text-sand-foreground shadow-lg ring-4 ring-background">
              <MessageCircle className="size-6" />
            </button>
          </div>
        ) : null}

        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 mx-auto grid w-full max-w-md grid-cols-5 items-end border-t bg-card/95 px-2 pt-1 pb-safe backdrop-blur-md">
          {TABS.slice(0, 2).map(tab)}
          <button type="button" onClick={() => setSheet({ kind: "report" })} aria-label="Report a trap" className="flex flex-col items-center gap-1 pb-2 text-xs font-semibold text-coral">
            <span className="-mt-6 grid size-14 place-items-center rounded-full bg-coral text-coral-foreground shadow-lg ring-4 ring-background"><Plus className="size-7" strokeWidth={2.6} /></span>
            Report
          </button>
          {TABS.slice(2).map(tab)}
        </nav>

        {sheet?.kind === "report" ? <ReportFlow lat={sheet.lat} lng={sheet.lng} /> : null}
        {sheet?.kind === "wildlife" ? <WildlifeForm /> : null}
        {sheet?.kind === "dock" ? <DockForm /> : null}
        {sheet?.kind === "guide" ? <GhostGuide /> : null}
      </div>
    </UICtx.Provider>
  );
}
