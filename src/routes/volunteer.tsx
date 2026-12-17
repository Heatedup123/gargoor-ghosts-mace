import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, CheckCircle2, Clock, Download, Loader2, MapPin, Navigation, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/app/BottomSheet";
import { PhotoPicker, type Verdict } from "@/components/app/PhotoPicker";
import { SubPage } from "@/components/app/SubPage";
import { SectionTitle, SuccessBurst, bigBtn } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { logVolunteer } from "@/lib/actions";
import { drawCertificate } from "@/lib/certificate";
import { VOLUNTEER_POINTS_PER_HOUR, fmtDate, uid, userStats } from "@/lib/game";
import { downloadDataUrl, getPosition } from "@/lib/image";
import { photoSrc } from "@/lib/photos";
import { VOLUNTEERING, type VolunteerActivity } from "@/lib/seed";
import { setState, useStore } from "@/lib/store";

export const Route = createFileRoute("/volunteer")({
  head: () => ({
    meta: [
      { title: "Volunteering — Gargoor Ghosts" },
      { name: "description", content: "Join beach cleanups, mangrove planting and trap recycling days in Al Dhafra and earn verified volunteering hours." },
      { property: "og:title", content: "Volunteering — Gargoor Ghosts" },
      { property: "og:description", content: "Join cleanups, mangrove planting and trap recycling days and earn verified volunteering hours." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VolunteerPage,
});

function VolunteerPage() {
  const s = useStore();
  const hours = userStats(s).hours;
  const [checkIn, setCheckIn] = useState<VolunteerActivity | null>(null);
  const goal = 20;

  function certificate() {
    const url = drawCertificate({
      kicker: "Certificate of volunteering",
      title: `${hours} Volunteer Hours`,
      name: s.user?.name ?? "Volunteer",
      lines: [`for ${s.volunteerLogs.length} marine conservation activit${s.volunteerLogs.length === 1 ? "y" : "ies"} in Al Dhafra,`, "each one checked in on site with photo and GPS."],
      id: `VH-${uid()}`,
    });
    downloadDataUrl(url, "gargoor-ghosts-volunteer-hours.png");
    toast.success("Certificate downloaded");
  }

  return (
    <SubPage title="Volunteering" intro="Give a morning to the sea. Sign up, check in on the day with a photo, and your hours are logged.">
      <section className="rounded-[1.5rem] bg-sea-gradient p-5 text-deep-foreground">
        <div className="flex items-end justify-between">
          <div><p className="text-sm opacity-85">Hours logged</p><p className="font-display text-5xl font-semibold tabular-nums" data-testid="hours">{hours}</p></div>
          <p className="text-end text-xs opacity-85">Goal: {goal} hours<br />{VOLUNTEER_POINTS_PER_HOUR} points per hour</p>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-background/20"><div className="h-full rounded-full bg-sand" style={{ width: `${Math.min(100, (hours / goal) * 100)}%` }} /></div>
        <Button className={`${bigBtn} mt-4 bg-sand text-sand-foreground hover:bg-sand/90`} disabled={hours === 0} onClick={certificate}><Download /> Download hours certificate</Button>
        {hours === 0 ? <p className="mt-2 text-center text-xs opacity-85">Log your first activity to unlock the certificate.</p> : null}
      </section>

      <div className="mt-6">
        <SectionTitle>Activities</SectionTitle>
        <div className="space-y-4">
          {VOLUNTEERING.map((a) => {
            const joined = s.volunteerJoined.includes(a.id);
            return (
              <article key={a.id} className="card-soft overflow-hidden">
                <img src={photoSrc(a.image) ?? ""} alt="" loading="lazy" className="aspect-[5/2] w-full object-cover" />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg leading-snug font-semibold">{a.title}</h3>
                    <span className="shrink-0 rounded-full bg-sea-soft px-2.5 py-1 text-xs font-bold">{a.hours} hours</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{a.about}</p>
                  <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><MapPin className="size-3.5" />{a.place}</span>
                    <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" />{a.when}</span>
                    <span className="flex items-center gap-1.5"><Users className="size-3.5" />{a.host}</span>
                    <span className="flex items-center gap-1.5"><Clock className="size-3.5" />{a.spots - (joined ? 1 : 0)} places left</span>
                  </div>
                  {joined ? (
                    <div className="mt-3.5 grid grid-cols-2 gap-2">
                      <Button className="h-10 rounded-full" onClick={() => setCheckIn(a)} aria-label={`Check in to ${a.title}`}>Check in</Button>
                      <Button variant="secondary" className="h-10 rounded-full" onClick={() => { setState((x) => ({ ...x, volunteerJoined: x.volunteerJoined.filter((i) => i !== a.id) })); toast("Sign-up cancelled"); }}>Cancel sign-up</Button>
                    </div>
                  ) : (
                    <Button className="mt-3.5 h-10 w-full rounded-full" aria-label={`Sign up for ${a.title}`} onClick={() => { setState((x) => ({ ...x, volunteerJoined: [...x.volunteerJoined, a.id] })); toast.success("You're signed up", { description: `${a.when} at ${a.place}` }); }}>Sign up</Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="mt-6">
        <SectionTitle>Your hours log</SectionTitle>
        <div className="card-soft divide-y">
          {s.volunteerLogs.map((l) => (
            <div key={l.id} className="flex items-center gap-3 px-4 py-3">
              <CheckCircle2 className={`size-5 shrink-0 ${l.verified ? "text-palm" : "text-muted-foreground"}`} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{l.title}</p><p className="text-xs text-muted-foreground">{fmtDate(l.date)} · {l.verified ? "Photo verified" : "Awaiting manual check"}</p></div>
              <span className="text-sm font-bold">{l.hours} h</span>
            </div>
          ))}
          {s.volunteerLogs.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">No hours yet. Sign up for an activity above.</p> : null}
        </div>
      </div>

      {checkIn ? <CheckIn a={checkIn} onClose={() => setCheckIn(null)} /> : null}
    </SubPage>
  );
}

function CheckIn({ a, onClose }: { a: VolunteerActivity; onClose: () => void }) {
  const s = useStore();
  const [photo, setPhoto] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number; real: boolean } | null>(null);
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  function finish() {
    if (!photo) return setErr("Add a photo from the activity.");
    if (!verdict) return setErr("Wait a moment while the photo is checked.");
    if (verdict.state === "rejected") return setErr("The photo doesn't show this activity. Try another one.");
    if (!pos) return setErr("Check in with your GPS position.");
    logVolunteer(a, verdict.state === "ok");
    setState((x) => ({ ...x, volunteerJoined: x.volunteerJoined.filter((i) => i !== a.id) }));
    setDone(true);
  }

  return (
    <BottomSheet open onClose={onClose} title={done ? "Hours logged" : "Check in"} subtitle={done ? undefined : `${a.title} · ${a.hours} hours`} tall>
      {done ? (
        <div>
          <SuccessBurst title={`${a.hours} hours added`} text={`+${a.hours * VOLUNTEER_POINTS_PER_HOUR} points. Thank you for showing up.`} />
          <Button className={bigBtn} onClick={onClose}>Done</Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <span className="mb-2 block text-[13px] font-semibold">1. A photo from the activity</span>
            <PhotoPicker value={photo} onChange={setPhoto} verdict={verdict} onVerdict={(v) => { setVerdict(v); setErr(""); }} expected={a.proof} />
          </div>
          <div>
            <span className="mb-2 block text-[13px] font-semibold">2. GPS check-in</span>
            {pos ? <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-palm"><CheckCircle2 className="size-4" /> Checked in at {pos.lat}, {pos.lng}{pos.real ? "" : " (demo position)"}</p> : null}
            <Button type="button" variant="secondary" className={bigBtn} disabled={locating} onClick={async () => { setLocating(true); setPos(await getPosition(s.settings.location)); setLocating(false); setErr(""); }}>
              {locating ? <><Loader2 className="animate-spin" /> Finding you…</> : <><Navigation /> {pos ? "Check in again" : "Check in here"}</>}
            </Button>
          </div>
          {err ? <p role="alert" className="text-[13px] font-medium text-destructive">{err}</p> : null}
          <Button className={bigBtn} onClick={finish}>Log my {a.hours} hours</Button>
        </div>
      )}
    </BottomSheet>
  );
}
