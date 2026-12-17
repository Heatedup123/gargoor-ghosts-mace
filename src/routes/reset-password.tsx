import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/app/Logo";
import { Field, bigBtn, inputCls } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Gargoor Ghosts" },
      { name: "description", content: "Set a new password for your Gargoor Ghosts account." },
      { property: "og:title", content: "Choose a new password — Gargoor Ghosts" },
      { property: "og:description", content: "Set a new password for your Gargoor Ghosts account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const nav = useNavigate();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (session && (recovery || event === "SIGNED_IN"))) setReady("ok");
    });
    void supabase.auth.getSession().then(({ data: d }) => setReady((r) => (d.session ? "ok" : r)));
    const t = setTimeout(() => setReady((r) => (r === "checking" ? "invalid" : r)), 5000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  async function save() {
    if (password.length < 8) return setErr("Use at least 8 characters.");
    setErr("");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setErr(error.message);
    toast.success("Password changed");
    void nav({ to: "/" });
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pt-12 pb-8 shadow-xl">
      <LogoMark className="size-12" />
      <h1 className="mt-5 text-3xl font-semibold">Choose a new password</h1>
      {ready === "checking" ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Checking your link…</p>
      ) : ready === "invalid" ? (
        <>
          <p className="mt-3 text-[15px] text-muted-foreground">This link has expired or was already used. Ask for a new one from the sign-in screen.</p>
          <Button className={`${bigBtn} mt-6`} onClick={() => void nav({ to: "/" })}>Back to sign in</Button>
        </>
      ) : (
        <form className="mt-6 space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field label="New password" error={err}>
            <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" />
          </Field>
          <Button type="submit" disabled={busy} className={bigBtn}>{busy ? <><Loader2 className="animate-spin" /> Saving…</> : "Save password"}</Button>
        </form>
      )}
    </div>
  );
}
