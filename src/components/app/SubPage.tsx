import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function SubPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="px-4 pt-4">
      <Link to="/profile" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground"><ArrowLeft className="size-4" /> Profile</Link>
      <h1 className="text-[28px] leading-tight font-semibold">{title}</h1>
      {intro ? <p className="mt-1.5 text-sm text-muted-foreground">{intro}</p> : null}
      <div className="mt-5">{children}</div>
    </div>
  );
}
