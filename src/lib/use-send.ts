import { useRef, useState } from "react";
import { apiPath } from "@/lib/api-path";
import { activeThread, useChatStore } from "@/lib/chat-store";
import { defaultControls, resolveModel } from "@/lib/controls";

const CLOSED =
  "Not sent. This provider has no key on the server, so the router fails closed instead of guessing another model.";

export function useSend() {
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const streaming = useChatStore((state) =>
    activeThread(state).messages.some((message) => message.status === "streaming"),
  );

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || streaming || busyRef.current) return;
    busyRef.current = true;
    setError(null);
    const state = useChatStore.getState();
    const controlsNow = state.controls ?? defaultControls();
    if (controlsNow.paused) {
      setError("Sending is paused in the admin panel.");
      busyRef.current = false;
      return;
    }
    const model = resolveModel(state.modelId, controlsNow);
    const started = state.beginExchange(text);
    if (!started) {
      busyRef.current = false;
      return;
    }

    if (!model.connected) {
      const note =
        model.id === "grok"
          ? "Not sent. Grok was closed in the admin panel, so the router fails closed."
          : CLOSED;
      useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "done", note);
      busyRef.current = false;
      return;
    }

    const thread = useChatStore
      .getState()
      .conversations.find((item) => item.id === started.conversationId);
    const history =
      thread?.messages
        .filter((message) => message.id !== started.assistantId && message.content.trim())
        .slice(-12)
        .map((message) => ({ role: message.role, content: message.content })) ?? [];

    const controls = useChatStore.getState().controls ?? defaultControls();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(apiPath("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          temperature: controls.temperature,
          maxTokens: controls.maxTokens,
          systemPrompt: controls.systemPrompt,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let message = "The model could not answer.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // Keep the generic message.
        }
        useChatStore
          .getState()
          .finishAssistant(started.conversationId, started.assistantId, "error", message);
        setError(message);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const line = chunk.split("\n").find((item) => item.startsWith("data:"));
          if (!line) continue;
          const payload = JSON.parse(line.slice(5).trim()) as {
            text?: string;
            error?: string;
            done?: boolean;
          };
          if (payload.error) {
            useChatStore
              .getState()
              .finishAssistant(started.conversationId, started.assistantId, "error", payload.error);
            setError(payload.error);
            return;
          }
          if (payload.text) {
            useChatStore
              .getState()
              .appendAssistant(started.conversationId, started.assistantId, payload.text);
          }
        }
      }
      useChatStore
        .getState()
        .finishAssistant(
          started.conversationId,
          started.assistantId,
          "done",
          "The model returned an empty reply.",
        );
    } catch (err) {
      if (controller.signal.aborted) {
        useChatStore
          .getState()
          .finishAssistant(started.conversationId, started.assistantId, "done", "Stopped.");
        return;
      }
      const message = err instanceof Error ? err.message : "The reply stopped early.";
      useChatStore
        .getState()
        .finishAssistant(started.conversationId, started.assistantId, "error", message);
      setError(message);
    } finally {
      busyRef.current = false;
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  return { send, stop, streaming, error, clearError: () => setError(null) };
}
