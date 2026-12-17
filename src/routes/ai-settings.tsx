import { createFileRoute } from "@tanstack/react-router";
import { Bot, CheckCircle2, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SubPage } from "@/components/app/SubPage";
import { Field, bigBtn, inputCls } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { DEFAULT_AI_SETTINGS, clearCustomApiKey, hasCustomApiKey, setCustomApiKey } from "@/lib/ai-config";
import { setState, useStore } from "@/lib/store";
import type { AiProvider, CustomAiProvider } from "@/lib/types";

export const Route = createFileRoute("/ai-settings")({
  head: () => ({
    meta: [
      { title: "AI model & API key — Gargoor Ghosts" },
      { name: "description", content: "Choose built-in AI or your own provider, model and API key for photo checks, Ghost Guide and WhatsApp." },
      { property: "og:title", content: "AI model & API key — Gargoor Ghosts" },
      { property: "og:description", content: "Choose the AI used for photo checks, Ghost Guide and WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AiSettingsPage,
});

const PROVIDERS: { id: CustomAiProvider; name: string; defaultModel: string; examples: string[] }[] = [
  { id: "openai", name: "OpenAI", defaultModel: "gpt-4o-mini", examples: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1"] },
  { id: "anthropic", name: "Anthropic", defaultModel: "claude-3-5-haiku-latest", examples: ["claude-3-5-haiku-latest", "claude-sonnet-4-5"] },
  { id: "gemini", name: "Google Gemini", defaultModel: "gemini-2.5-flash", examples: ["gemini-2.5-flash", "gemini-2.5-pro"] },
  { id: "openrouter", name: "OpenRouter", defaultModel: "openai/gpt-4o-mini", examples: ["openai/gpt-4o-mini", "anthropic/claude-sonnet-4.5", "google/gemini-2.5-flash"] },
];

function AiSettingsPage() {
  const s = useStore();
  const [provider, setProvider] = useState<AiProvider>(s.ai.provider);
  const [model, setModel] = useState(s.ai.model || PROVIDERS[0]?.defaultModel || "");
  const [apiKey, setApiKey] = useState("");
  const [keyReady, setKeyReady] = useState(() => s.ai.provider !== "builtin" && hasCustomApiKey(s.ai.provider));
  const [error, setError] = useState("");
  const selected = PROVIDERS.find((p) => p.id === provider);

  function chooseProvider(value: AiProvider) {
    setProvider(value);
    setError("");
    setApiKey("");
    setKeyReady(value !== "builtin" && hasCustomApiKey(value));
    if (value !== "builtin") setModel(PROVIDERS.find((p) => p.id === value)?.defaultModel ?? "");
  }

  function save() {
    if (provider === "builtin") {
      clearCustomApiKey();
      setApiKey("");
      setKeyReady(false);
      setState((x) => ({ ...x, ai: { ...DEFAULT_AI_SETTINGS } }));
      toast.success("Built-in AI selected");
      return;
    }
    if (!model.trim()) {
      setError("Enter the exact model name from your AI provider.");
      return;
    }
    if (!apiKey.trim() && !keyReady) {
      setError("Enter your API key to use a custom AI provider.");
      return;
    }
    if (apiKey.trim()) setCustomApiKey(provider, apiKey);
    setState((x) => ({ ...x, ai: { provider, model: model.trim() } }));
    setApiKey("");
    setKeyReady(true);
    setError("");
    toast.success("Custom AI settings saved", { description: "Photo checks, Ghost Guide and WhatsApp now use this selection." });
  }

  function removeKey() {
    clearCustomApiKey();
    setProvider("builtin");
    setApiKey("");
    setKeyReady(false);
    setState((x) => ({ ...x, ai: { ...DEFAULT_AI_SETTINGS } }));
    toast("Custom key removed", { description: "Built-in AI is selected again." });
  }

  return (
    <SubPage title="AI model & API key" intro="One choice powers photo recognition, Ghost Guide and smart WhatsApp replies.">
      <div className="mb-4 flex items-start gap-3 rounded-3xl bg-sea-soft p-4 text-sm">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-sea" />
        <p><b>Built-in AI stays the default.</b> Custom AI is optional and uses your own provider account and billing.</p>
      </div>

      <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="AI source">
          <select className={inputCls} aria-label="AI source" data-testid="ai-provider" value={provider} onChange={(e) => chooseProvider(e.target.value as AiProvider)}>
            <option value="builtin">Built-in AI (no key needed)</option>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name} — my API key</option>)}
          </select>
        </Field>

        {provider !== "builtin" && selected ? (
          <>
            <Field label="Model name" hint="Choose a vision-capable model for photo checks, or type the exact model ID enabled on your account.">
              <input className={inputCls} aria-label="Model name" data-testid="ai-model" list="ai-model-suggestions" value={model} onChange={(e) => setModel(e.target.value)} placeholder={selected.defaultModel} maxLength={120} />
              <datalist id="ai-model-suggestions">{selected.examples.map((name) => <option key={name} value={name} />)}</datalist>
            </Field>
            <Field label={`${selected.name} API key`} error={error} hint={keyReady ? "A key is already entered for this tab. Leave blank to keep it." : "Your key is used only for AI requests in this tab."}>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-4 left-4 size-4 text-muted-foreground" />
                <input className={`${inputCls} pl-11`} aria-label={`${selected.name} API key`} data-testid="ai-key" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={keyReady ? "••••••••••••" : "Paste your API key"} maxLength={500} />
              </div>
            </Field>
            {keyReady ? <p className="flex items-center gap-2 text-sm font-semibold text-palm" role="status"><CheckCircle2 className="size-4" /> Key ready for this tab</p> : null}
          </>
        ) : error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}

        <Button type="submit" className={bigBtn}><Bot /> Save AI settings</Button>
      </form>

      <div className="mt-5 rounded-3xl border bg-card p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-semibold text-foreground"><ShieldCheck className="size-4 text-palm" /> Key privacy</p>
        <p className="mt-2">The key is never written into your saved app data. It stays in this tab's memory only, so you will need to enter it again after a refresh or when you open a new tab.</p>
      </div>

      {s.ai.provider !== "builtin" || keyReady ? (
        <Button type="button" variant="secondary" className="mt-4 w-full rounded-full" onClick={removeKey}>Remove custom key and use built-in AI</Button>
      ) : null}
    </SubPage>
  );
}
