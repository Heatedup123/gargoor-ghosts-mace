export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="18" fill="var(--deep)" />
      <path d="M14 44c0-12 8-22 18-22s18 10 18 22" fill="none" stroke="var(--sand)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M22 44c0-9 4.5-16 10-16s10 7 10 16M32 22v22M15 36h34M12 44h40" fill="none" stroke="var(--sand)" strokeWidth="2.2" strokeLinecap="round" opacity=".75" />
      <circle cx="26" cy="33" r="2.2" fill="var(--deep-foreground)" />
      <circle cx="38" cy="33" r="2.2" fill="var(--deep-foreground)" />
      <path d="M12 51c3.5-2.5 6.5-2.5 10 0s6.5 2.5 10 0 6.5-2.5 10 0 6.5 2.5 10 0" fill="none" stroke="var(--sea)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-none">
        <div className="font-display text-[17px] font-semibold tracking-tight">Gargoor Ghosts</div>
        <div className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">Al Dhafra</div>
      </div>
    </div>
  );
}
