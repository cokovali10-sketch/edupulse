import { get } from "../db";
import { getOrgSettings } from "../settings";

export interface AiConfig {
  /** "grounded" means no external LLM: deterministic answers built from the same permission-checked tools. */
  provider: "openai" | "openrouter" | "ollama" | "grounded";
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  enabled: boolean;
}

const PRESETS: Record<string, { baseUrl: string; model: string }> = {
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3.1" },
};

/**
 * Resolves the effective AI provider configuration.
 * API keys come ONLY from server-side ENV variables (never from the client or DB).
 * An organisation can disable the assistant or pin a provider/model in its settings.
 */
export function resolveAiConfig(orgId: number): AiConfig {
  const settings = getOrgSettings(orgId);
  const envProvider = (process.env.AI_PROVIDER || "none").toLowerCase().trim();
  const orgProvider = (settings.ai.provider || "").toLowerCase().trim();
  const providerName = orgProvider || envProvider;
  const preset = PRESETS[providerName];
  const apiKey = (process.env.AI_API_KEY || "").trim();
  const baseUrl = (process.env.AI_BASE_URL || preset?.baseUrl || "").replace(/\/$/, "");
  const model = settings.ai.model || process.env.AI_MODEL || preset?.model || "";
  const usable = Boolean(preset && baseUrl && model && (apiKey || providerName === "ollama"));
  return {
    provider: usable ? (providerName as AiConfig["provider"]) : "grounded",
    baseUrl,
    apiKey,
    model,
    temperature: Number(process.env.AI_TEMPERATURE) || 0.3,
    maxTokens: Number(process.env.AI_MAX_TOKENS) || 900,
    enabled: settings.ai.enabled !== false,
  };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
  name?: string;
}

/** One OpenAI-compatible chat completion call. Returns the assistant message or throws. */
export async function chatCompletion(config: AiConfig, messages: ChatMessage[], tools?: unknown[]): Promise<ChatMessage> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  if (config.provider === "openrouter") {
    headers["HTTP-Referer"] = process.env.APP_URL || "http://localhost:3000";
    headers["X-Title"] = "EduPulse";
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        ...(tools && tools.length ? { tools, tool_choice: "auto" } : {}),
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`AI provider HTTP ${res.status}: ${text.slice(0, 300)}`);
    }
    const json = (await res.json()) as { choices?: { message?: ChatMessage }[] };
    const msg = json.choices?.[0]?.message;
    if (!msg) throw new Error("AI provider returned an empty response");
    return msg;
  } finally {
    clearTimeout(timer);
  }
}

export function aiProviderInfo(orgId: number) {
  const c = resolveAiConfig(orgId);
  return { provider: c.provider, model: c.provider === "grounded" ? "grounded-tools" : c.model, external: c.provider !== "grounded" };
}
