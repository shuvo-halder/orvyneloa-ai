/**
 * Minimal Server-Sent Events parsing for the chat client (MN-P04-008).
 * Pure and unit-tested: handles chunks split across network reads.
 */

export interface RawSseEvent {
  event: string;
  data: string;
}

export function parseSseChunk(buffer: string): { events: RawSseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? "";
  const events: RawSseEvent[] = [];

  for (const part of parts) {
    let eventName = "message";
    const dataLines: string[] = [];
    for (const line of part.split("\n")) {
      if (line.startsWith("event:")) eventName = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      // Comments (`: ...` heartbeats) are ignored.
    }
    if (dataLines.length > 0) {
      events.push({ event: eventName, data: dataLines.join("\n") });
    }
  }

  return { events, rest };
}

export interface ModelSelection {
  mode: "manual" | "auto";
  providerSlug?: string;
  modelKey?: string;
}

export const MODEL_SELECTION_STORAGE_KEY = "modelnest.modelSelection";

export function parseModelSelection(raw: string | null): ModelSelection {
  if (!raw) return { mode: "manual", providerSlug: "mock", modelKey: "mock-fast" };
  try {
    const parsed = JSON.parse(raw) as ModelSelection;
    if (parsed.mode === "auto") return { mode: "auto" };
    if (parsed.providerSlug && parsed.modelKey) {
      return { mode: "manual", providerSlug: parsed.providerSlug, modelKey: parsed.modelKey };
    }
  } catch {
    // Fall through to the mock default.
  }
  return { mode: "manual", providerSlug: "mock", modelKey: "mock-fast" };
}

export function readModelSelection(): ModelSelection {
  try {
    return parseModelSelection(window.localStorage.getItem(MODEL_SELECTION_STORAGE_KEY));
  } catch {
    return parseModelSelection(null);
  }
}

export function writeModelSelection(selection: ModelSelection) {
  try {
    window.localStorage.setItem(MODEL_SELECTION_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Non-fatal.
  }
}
