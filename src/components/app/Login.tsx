import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowLeft, Building2, Fish, GraduationCap, Languages, Loader2, Mail, MessageCircle, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import hero from "@/assets/hero.jpg";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { LICENCE_RE, isLive, loginDemo, setRole, setState, updateUser, useStore } from "@/lib/store";
import { enqueue } from "@/lib/sync";
import type { Role } from "@/lib/types";
import { LogoMark } from "./Logo";
import { Field, bigBtn, inputCls } from "./ui";

// Google's own mark and colours: the brand rules ask for these exact values.
const GoogleG = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-[18px] shrink-0" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
  </svg>
);

const phoneOk = (v: string) => /^5\d{8}$/.test(v.replace(/\s/g, ""));
const fmtPhone = (v: string) => {
  const d = v.replace(/\s/g, "");
  return `+971 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
};
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const providerBtn = "flex h-12 w-full items-center justify-center gap-2.5 rounded-full border text-sm font-medium";

export function Login() {
  const lang = useStore().lang;
  const [mode, setMode] = useState<"home" | "signin" | "signup" | "forgot" | "sent">("home");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sentText, setSentText] = useState("");

  async function social(provider: "google" | "lovable") {
    setErr({});
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) setErr({ form: "Sign-in did not finish. Please try again." });
  }

  async function submit() {
    const e: Record<string, string> = {};
    if (mode === "signup" && name.trim().length < 2) e["name"] = "Please enter your name.";
    if (!emailOk(email)) e["email"] = "Enter your email address, like name@example.com.";
    if (mode !== "forgot" && password.length < 8) e["password"] = "Use at least 8 characters.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (!navigator.onLine) return setErr({ form: "You need signal to sign in. Once signed in, reporting works without it." });
    setBusy(true);
    try {
      const mail = email.trim().toLowerCase();
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) setErr({ form: /confirm/i.test(error.message) ? "Open the link we emailed you to confirm your address, then sign in." : "That email and password don't match. Check them and try again." });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: mail, password, options: { data: { full_name: name.trim() } } });
        if (error) setErr({ form: /already|registered|exists/i.test(error.message) ? "That email already has an account. Sign in instead." : error.message });
        else if (data.session) toast.success("Account created. Welcome aboard");
        else setErr({ form: "Account setup did not finish. Please sign in with your new email and password." });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) setErr({ form: error.message });
        else {
          setSentText(`If ${mail} has an account, a link to choose a new password is on its way.`);
          setMode("sent");
        }
      }
    } catch {
      setErr({ form: "Could not reach the server. Check your signal and try again." });
    } finally {
      setBusy(false);
    }
  }

  const go = (m: typeof mode) => { setErr({}); setMode(m); };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background shadow-xl">
      <div className="relative h-[34dvh] min-h-56 overflow-hidden rounded-b-[2.5rem]">
        <img src={hero} alt="Shallow turquoise water and a dhow off Al Dhafra" fetchPriority="high" width={900} height={1200} className="size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-deep/70 via-deep/5 to-transparent" />
        <button type="button" data-keep onClick={() => setState((x) => ({ ...x, lang: x.lang === "ar" ? "en" : "ar" }))} aria-label="Change language" className="absolute end-4 top-4 flex h-10 items-center gap-2 rounded-full bg-background/90 px-4 text-sm font-bold text-foreground shadow-md">
          <Languages className="size-4" /> {lang === "ar" ? "English" : "العربية"}
        </button>
        <div className="absolute inset-x-6 bottom-6 flex items-end gap-3 text-deep-foreground">
          <LogoMark className="size-14 shrink-0 rounded-2xl ring-2 ring-background/40" />
          <div>
            <h1 className="text-3xl leading-none font-semibold">Gargoor Ghosts</h1>
            <p className="mt-1.5 text-sm text-deep-foreground/85">Find lost traps. Earn rewards. Keep Al Dhafra's sea alive.</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-6 pt-6 pb-8">
        {mode === "home" ? (
          <>
            <h2 className="text-2xl font-semibold">Ahlan wa sahlan</h2>
            <p className="mt-1 text-sm text-muted-foreground">Sign in once. After that you can report traps even with no signal at sea.</p>
            <div className="mt-6 space-y-3">
              <button type="button" onClick={() => void social("google")} className={`${providerBtn} border-[#747775] bg-[#FFFFFF] text-[#1F1F1F]`}>
                <GoogleG /> Continue with Google
              </button>
              <Button type="button" variant="outline" className={`${providerBtn} bg-card`} onClick={() => void social("lovable")}>
                <LovableMark className="size-[18px]" /> Continue with Lovable
              </Button>
              <Button className={bigBtn} onClick={() => go("signin")}>
                <Mail /> Continue with email
              </Button>
            </div>
            {err["form"] ? <p role="alert" className="mt-3 text-[13px] font-medium text-destructive">{err["form"]}</p> : null}
            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />just looking?<span className="h-px flex-1 bg-border" /></div>
            <Button variant="secondary" className={`${bigBtn} bg-sand text-sand-foreground hover:bg-sand/85`} onClick={() => { loginDemo(); toast.success("Demo mode: sample data, saved on this phone only"); }}>
              Skip to Demo
            </Button>
            <p className="mt-auto pt-8 text-center text-xs text-muted-foreground">A community project for the fishermen, students and businesses of Al Dhafra.</p>
          </>
        ) : mode === "sent" ? (
          <>
            <h2 className="text-2xl font-semibold">Check your email</h2>
            <p className="mt-2 text-[15px] text-muted-foreground">{sentText}</p>
            <Button className={`${bigBtn} mt-6`} onClick={() => go("signin")}>Back to sign in</Button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => go(mode === "forgot" ? "signin" : "home")} className="mb-4 flex items-center gap-1.5 self-start text-sm font-semibold text-muted-foreground">
              <ArrowLeft className="size-4" /> Back
            </button>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
              <h2 className="text-2xl font-semibold">{mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : "Forgot your password?"}</h2>
              {mode === "forgot" ? <p className="text-sm text-muted-foreground">Enter your email and we'll send a link to choose a new one.</p> : null}
              {mode === "signup" ? <Field label="Your name" error={err["name"]} hint="Shown on the leaderboard. Your trap reports stay anonymous."><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ahmed Al Marri" autoComplete="name" /></Field> : null}
              <Field label="Email" error={err["email"]}><input className={inputCls} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" /></Field>
              {mode !== "forgot" ? <Field label="Password" error={err["password"]}><input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "signup" ? "new-password" : "current-password"} /></Field> : null}
              {err["form"] ? <p role="alert" className="text-[13px] font-medium text-destructive">{err["form"]}</p> : null}
              <Button type="submit" disabled={busy} className={bigBtn}>{busy ? <><Loader2 className="animate-spin" /> One moment…</> : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send link"}</Button>
            </form>
            {mode === "signin" ? (
              <div className="mt-4 flex items-center justify-between text-sm font-semibold">
                <button type="button" className="text-sea" onClick={() => go("signup")}>Create an account</button>
                <button type="button" className="text-muted-foreground" onClick={() => go("forgot")}>Forgot password?</button>
              </div>
            ) : mode === "signup" ? (
              <button type="button" className="mt-4 self-start text-sm font-semibold text-sea" onClick={() => go("signin")}>I already have an account</button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

const ROLES: { id: Role; name: string; text: string; icon: typeof Fish }[] = [
  { id: "fisher", name: "Fisher", text: "I go to sea and can find and haul traps.", icon: Fish },
  { id: "student", name: "Student", text: "I join cleanups, planting and quizzes.", icon: GraduationCap },
  { id: "company", name: "Company", text: "We adopt traps and sponsor fishermen.", icon: Building2 },
  { id: "public", name: "Public", text: "I want to help and follow along.", icon: Users },
];

export function Onboarding() {
  const s = useStore();
  const [role, pickRole] = useState<Role>("fisher");
  const [wa, setWa] = useState((s.user?.phone ?? "").replace("+971", "").replace(/\s/g, ""));
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [lic, setLic] = useState(s.user?.license ?? "");
  const done = () => setState((x) => ({ ...x, onboarding: "done" }));

  function saveLicence() {
    const v = lic.trim().toUpperCase();
    if (!LICENCE_RE.test(v)) return setErr("Use 5 to 16 letters, numbers or dashes, like EAD-F-20418.");
    setErr("");
    updateUser({ license: v, role: "fisher" });
    if (s.user) enqueue({ t: "profile", name: s.user.name, role: "fisher", license: v });
    done();
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pt-10 pb-8 shadow-xl">
      <LogoMark className="size-12" />
      {s.onboarding === "role" ? (
        <>
          <h1 className="mt-5 text-3xl font-semibold">Nice to meet you, {s.user?.name.split(" ")[0]}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">How will you take part? You can change this later in your profile.</p>
          <div role="radiogroup" aria-label="Your role" className="mt-6 space-y-3">
            {ROLES.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={role === r.id} onClick={() => pickRole(r.id)} className={`flex w-full items-center gap-4 rounded-3xl border-2 p-4 text-start transition-colors ${role === r.id ? "border-primary bg-sea-soft" : "border-border bg-card"}`}>
                <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${role === r.id ? "bg-primary text-primary-foreground" : "bg-secondary"}`}><r.icon className="size-6" /></span>
                <span className="min-w-0"><span className="block font-semibold">{r.name}</span><span className="block text-sm text-muted-foreground">{r.text}</span></span>
              </button>
            ))}
          </div>
          <Button className={`${bigBtn} mt-auto`} onClick={() => {
            const needsLicence = role === "fisher" && !s.user?.license;
            setRole(role);
            if (!needsLicence && isLive(s) && s.user) enqueue({ t: "profile", name: s.user.name, role });
          }}>Continue</Button>
        </>
      ) : s.onboarding === "license" ? (
        <>
          <h1 className="mt-5 text-3xl font-semibold">Your fishing licence</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Fishermen need their EAD fishing licence number to take part.</p>
          <form className="mt-6 flex flex-1 flex-col" noValidate onSubmit={(e) => { e.preventDefault(); saveLicence(); }}>
            <Field label="EAD licence number" error={err} hint="Printed on your EAD fishing licence card.">
              <input className={`${inputCls} uppercase`} dir="ltr" value={lic} onChange={(e) => setLic(e.target.value)} placeholder="EAD-F-00000" autoCapitalize="characters" autoComplete="off" />
            </Field>
            <div className="mt-auto space-y-3 pt-8">
              <Button type="submit" className={bigBtn}>Continue</Button>
              <Button type="button" variant="ghost" className={bigBtn} onClick={() => { setErr(""); setState((x) => ({ ...x, onboarding: "role" })); }}>Choose a different role</Button>
            </div>
          </form>
        </>
      ) : (
        <>
          <h1 className="mt-5 text-3xl font-semibold">Link WhatsApp</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Get your report IDs, weigh-in results and prizes as WhatsApp messages, and report traps just by sending a photo.</p>
          <form className="mt-6 space-y-4" noValidate onSubmit={(e) => {
            e.preventDefault();
            if (!sent) {
              if (!phoneOk(wa)) return setErr("Enter a UAE mobile number: 9 digits starting with 5.");
              setErr(""); setSent(true); toast("Code sent on WhatsApp", { description: "Demo code: 1234" });
              return;
            }
            if (code !== "1234") return setErr("That code isn't right. The demo code is 1234.");
            updateUser({ whatsapp: fmtPhone(wa) });
            toast.success("WhatsApp linked");
            done();
          }}>
            <Field label="WhatsApp number" error={!sent ? err : null} hint={s.user?.phone ? "We filled in your sign-in number. Change it if your WhatsApp is different." : ""}>
              <div className="flex gap-2">
                <span className="grid h-12 place-items-center rounded-2xl border border-input bg-secondary px-3.5 text-[15px] font-semibold">+971</span>
                <input className={inputCls} inputMode="numeric" value={wa} disabled={sent} onChange={(e) => setWa(e.target.value.replace(/[^\d\s]/g, ""))} placeholder="50 123 4567" />
              </div>
            </Field>
            {sent ? (
              <Field label="Code from WhatsApp" error={err} hint="Demo code: 1234">
                <input className={`${inputCls} text-center text-2xl font-semibold tracking-[0.5em]`} inputMode="numeric" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••" />
              </Field>
            ) : null}
            <Button type="submit" className={`${bigBtn} bg-whatsapp text-primary-foreground hover:bg-whatsapp/90`}><MessageCircle /> {sent ? "Verify and link" : "Send code on WhatsApp"}</Button>
          </form>
          <Button variant="ghost" className={`${bigBtn} mt-3`} onClick={done}>Not now</Button>
        </>
      )}
    </div>
  );
}
