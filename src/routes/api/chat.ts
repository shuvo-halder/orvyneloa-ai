import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_SYSTEM } from "@/lib/controls";

const MODEL = "grok-4.5";
const MAX_MESSAGES = 12;
const MAX_CHARS = 4000;
const WINDOW_MS = 60_000;
const MAX_HITS = 12;

const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

type Incoming = { role: "user" | "assistant"; content: string };

function parseMessages(body: unknown): Incoming[] | null {
  if (!body || typeof body !== "object") return null;
  const messages = (body as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return null;
  }
  const parsed: Incoming[] = [];
  for (const item of messages) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim();
    if (!text || text.length > MAX_CHARS) return null;
    parsed.push({ role, content: text });
  }
  if (parsed[parsed.length - 1]?.role !== "user") return null;
  return parsed;
}

function readOptions(body: object) {
  const raw = body as { temperature?: unknown; maxTokens?: unknown; systemPrompt?: unknown };
  const temperature =
    typeof raw.temperature === "number" && raw.temperature >= 0 && raw.temperature <= 1
      ? raw.temperature
      : 0.4;
  const maxTokens =
    typeof raw.maxTokens === "number" ? Math.min(700, Math.max(64, Math.round(raw.maxTokens))) : 700;
  const prompt = typeof raw.systemPrompt === "string" ? raw.systemPrompt.trim().slice(0, 800) : "";
  return { temperature, maxTokens, system: prompt || DEFAULT_SYSTEM };
}
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env.XAI_API_KEY;
        if (!apiKey) {
          return Response.json({ error: "The model is not available in this preview." }, { status: 503 });
        }
        if (limited(clientIp(request))) {
          return Response.json(
            { error: "Too many messages in a short time. Wait a moment and try again." },
            { status: 429 },
          );
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "That request could not be read." }, { status: 400 });
        }
        const messages = parseMessages(body);
        if (!messages || !body || typeof body !== "object") {
          return Response.json({ error: "Send a shorter message and try again." }, { status: 400 });
        }
        const options = readOptions(body);

        let upstream: Response;
        try {
          upstream = await fetch("https://api.x.ai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            signal: request.signal,
            body: JSON.stringify({
              model: MODEL,
              stream: true,
              max_tokens: options.maxTokens,
              temperature: options.temperature,
              messages: [{ role: "system", content: options.system }, ...messages],
            }),
          });
        } catch {
          return Response.json({ error: "Could not reach the model." }, { status: 502 });
        }

        if (!upstream.ok || !upstream.body) {
          return Response.json(
            { error: `The model returned an error (${upstream.status}).` },
            { status: 502 },
          );
        }

        const encoder = new TextEncoder();
        const decoder = new TextDecoder();
        const stream = new ReadableStream({
          async start(controller) {
            const reader = upstream.body!.getReader();
            let buffer = "";
            const send = (payload: unknown) => {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
            };
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith("data:")) continue;
                  const data = trimmed.slice(5).trim();
                  if (!data || data === "[DONE]") continue;
                  try {
                    const json = JSON.parse(data) as {
                      choices?: { delta?: { content?: string } }[];
                    };
                    const text = json.choices?.[0]?.delta?.content;
                    if (text) send({ text });
                  } catch {
                    // Ignore keepalives and partial frames.
                  }
                }
              }
              send({ done: true });
            } catch {
              send({ error: "The reply stopped early." });
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
          },
        });
      },
    },
  },
});
