import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BROWSER_MOCK_STORAGE_KEYS,
  CLEAR_MOCK_DATA_EVENT,
  clearBrowserMockData,
} from "@/lib/chat/clear-browser-data";

describe("clearBrowserMockData (issue #30)", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    globalThis.window = originalWindow;
    vi.restoreAllMocks();
  });

  it("removes mock store, model selection, and theme keys", () => {
    const removed: string[] = [];
    globalThis.window = {
      localStorage: {
        removeItem: (key: string) => {
          removed.push(key);
        },
      },
    } as unknown as Window & typeof globalThis;

    clearBrowserMockData();

    expect(removed).toEqual([...BROWSER_MOCK_STORAGE_KEYS]);
    expect(removed).toContain("orvyneloa.mock.v1");
    expect(removed).toContain("orvyneloa.modelSelection");
    expect(removed).toContain("orvyneloa-theme");
  });

  it("swallows storage errors and is a no-op without window", () => {
    globalThis.window = {
      localStorage: {
        removeItem: () => {
          throw new Error("denied");
        },
      },
    } as unknown as Window & typeof globalThis;
    expect(() => clearBrowserMockData()).not.toThrow();

    globalThis.window = undefined as unknown as Window & typeof globalThis;
    expect(() => clearBrowserMockData()).not.toThrow();
  });
});

describe("clearBrowserMockData same-tab reset signal (issue #60)", () => {
  it("dispatches the clear event after removing keys", () => {
    const dispatched: string[] = [];
    globalThis.window = {
      localStorage: { removeItem: () => undefined },
      dispatchEvent: (event: Event) => {
        dispatched.push(event.type);
        return true;
      },
    } as unknown as Window & typeof globalThis;
    clearBrowserMockData();
    expect(dispatched).toEqual([CLEAR_MOCK_DATA_EVENT]);
    globalThis.window = undefined as unknown as Window & typeof globalThis;
  });
});
