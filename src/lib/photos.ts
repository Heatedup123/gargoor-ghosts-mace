import seabed from "@/assets/trap-seabed.jpg";
import hauled from "@/assets/trap-hauled.jpg";
import sonar from "@/assets/sonar.jpg";
import cleanup from "@/assets/cleanup.jpg";
import mangrove from "@/assets/mangrove.jpg";
import hero from "@/assets/hero.jpg";

const LIB: Record<string, string> = { seabed, hauled, sonar, cleanup, mangrove, hero };

/** Photos are stored either as a library key (seed data) or as a data URL (user uploads). */
export function photoSrc(p: string | null): string | null {
  if (!p) return null;
  if (p.startsWith("data:") || p.startsWith("http") || p.startsWith("/")) return p;
  return LIB[p] ?? null;
}
