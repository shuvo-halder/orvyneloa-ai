export type ModelId = "grok" | "gemini" | "groq" | "openrouter";

export type ModelInfo = {
  id: ModelId;
  name: string;
  provider: string;
  connected: boolean;
  note: string;
};

export const MODELS: readonly ModelInfo[] = [
  {
    id: "grok",
    name: "Grok 4.5",
    provider: "xAI",
    connected: true,
    note: "Live in this preview",
  },
  {
    id: "gemini",
    name: "Gemini",
    provider: "Google",
    connected: false,
    note: "Key required",
  },
  {
    id: "groq",
    name: "Groq",
    provider: "Groq",
    connected: false,
    note: "Key required",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    provider: "OpenRouter",
    connected: false,
    note: "Key required",
  },
];

export function modelById(id: ModelId): ModelInfo {
  return MODELS.find((model) => model.id === id) ?? MODELS[0];
}
