import type { AiRequestConfig, AiSettings, CustomAiProvider } from "./types";

// The key deliberately lives only in this tab's memory. AppState is persisted,
// so credentials must never be added to it.
let custom: { provider: CustomAiProvider; apiKey: string } | null = null;

export const DEFAULT_AI_SETTINGS: AiSettings = { provider: "builtin", model: "" };

export function setCustomApiKey(provider: CustomAiProvider, apiKey: string) {
  custom = { provider, apiKey: apiKey.trim() };
}

export function clearCustomApiKey() {
  custom = null;
}

export function hasCustomApiKey(provider: CustomAiProvider): boolean {
  return custom?.provider === provider && custom.apiKey.length > 0;
}

/** Null means the visitor selected custom AI but must re-enter this tab's key. */
export function resolveAiConfig(settings: AiSettings): AiRequestConfig | null {
  if (settings.provider === "builtin") return { provider: "builtin" };
  if (!custom || custom.provider !== settings.provider || !custom.apiKey) return null;
  return { provider: settings.provider, model: settings.model, apiKey: custom.apiKey };
}
