import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Sheet =
  | null
  | { kind: "report"; lat?: number; lng?: number }
  | { kind: "wildlife" }
  | { kind: "dock" }
  | { kind: "guide" };

export const UICtx = createContext<{ sheet: Sheet; open: (s: Sheet) => void; close: () => void }>({
  sheet: null,
  open: () => {},
  close: () => {},
});
export const useUI = () => useContext(UICtx);

export function Chip({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string | null | undefined; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1.5 block text-[13px] font-medium text-destructive">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  "h-12 w-full rounded-2xl border border-input bg-card px-4 text-[15px] outline-hidden placeholder:text-muted-foreground/70 focus:border-ring focus:ring-3 focus:ring-ring/25";

export const bigBtn = "h-12 w-full rounded-full text-[15px] font-semibold";

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-end justify-between gap-3 px-1">
      <h2 className="text-[19px] font-semibold">{children}</h2>
      {action}
    </div>
  );
}

export function SuccessBurst({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="relative grid size-24 place-items-center">
        <span className="absolute inset-3 rounded-full bg-palm/30 animate-ripple" />
        <span className="grid size-20 place-items-center rounded-full bg-palm text-primary-foreground animate-pop">
          <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
      </div>
      <h3 className="mt-4 text-2xl font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
