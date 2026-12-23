import { describe, expect, it } from "vitest";

import {
  createOpenAICompatibleAdapter,
  createSecureProviderFetch,
  isNonPublicIp,
  normalizeHostname,
  normalizeProviderSdkError,
  resolvePublicHostname,
  validateOpenAICompatibleConfig,
} from "@/lib/ai/providers/openai-compatible";
import type { ProviderChatRequest, ProviderEvent } from "@/lib/ai/providers/types";

const CONFIG = {
  baseURL: "https://api.example.test/v1",
  apiKey: "test-key-value",
  allowedHosts: ["api.example.test"],
};

async function collect(adapter: ReturnType<typeof createOpenAICompatibleAdapter>) {
  const events: ProviderEvent[] = [];
  const request: ProviderChatRequest = {
    modelKey: "test-model",
    messages: [{ role: "user", content: "hi" }],
  };
  for await (const event of adapter.streamChat(request, new AbortController().signal)) {
    events.push(event);
  }
  return events;
}

describe("OpenAI-compatible config validation (MN-P04-003)", () => {
  it("accepts an allowlisted https config", () => {
    expect(validateOpenAICompatibleConfig(CONFIG)).toEqual([]);
  });

  it("rejects http, non-allowlisted hosts, embedded credentials, and missing keys", () => {
    expect(
      validateOpenAICompatibleConfig({ ...CONFIG, baseURL: "http://api.example.test/v1" }),
    ).toContain("baseURL must use https");
    expect(
      validateOpenAICompatibleConfig({ ...CONFIG, baseURL: "https://evil.test/v1" }),
    ).toContain("baseURL host is not on the allowlist");
    expect(
      validateOpenAICompatibleConfig({
        ...CONFIG,
        baseURL: "https://user:pass@api.example.test/v1",
      }),
    ).toContain("baseURL must not contain embedded credentials");
    expect(validateOpenAICompatibleConfig({ ...CONFIG, apiKey: " " })).toContain(
      "apiKey is required",
    );
    expect(() =>
      createOpenAICompatibleAdapter({ ...CONFIG, baseURL: "http://api.example.test/v1" }),
    ).toThrow(/Invalid OpenAI-compatible configuration/);
  });

  it("validates requestTimeoutMs when provided (issue #22)", () => {
    expect(validateOpenAICompatibleConfig({ ...CONFIG, requestTimeoutMs: 45_000 })).toEqual([]);
    expect(validateOpenAICompatibleConfig({ ...CONFIG, requestTimeoutMs: 0 })).toContain(
      "requestTimeoutMs must be a positive number",
    );
    expect(validateOpenAICompatibleConfig({ ...CONFIG, requestTimeoutMs: -5 })).toContain(
      "requestTimeoutMs must be a positive number",
    );
  });
});

describe("normalizeProviderSdkError", () => {
  it("maps statuses without leaking upstream messages", () => {
    const secretMessage = "invalid api key sk-live-secret-value";
    const auth = normalizeProviderSdkError({ status: 401, message: secretMessage });
    expect(auth.code).toBe("authentication_failed");
    expect(auth.message).not.toContain("sk-live-secret-value");

    expect(normalizeProviderSdkError({ status: 429, message: "rate limit exceeded" }).code).toBe(
      "rate_limited",
    );
    expect(normalizeProviderSdkError({ status: 429, message: "insufficient quota" }).code).toBe(
      "quota_exhausted",
    );
    expect(normalizeProviderSdkError({ status: 503, message: "down" }).code).toBe(
      "provider_unavailable",
    );
  });
});

describe("isNonPublicIp (issue #32)", () => {
  it("flags private, loopback, link-local, and reserved IPv4 ranges", () => {
    for (const ip of [
      "10.0.0.5",
      "172.16.0.1",
      "172.31.255.254",
      "192.168.1.1",
      "127.0.0.1",
      "0.0.0.0",
      "169.254.169.254",
      "100.64.0.1",
      "198.18.0.1",
      "192.0.2.1",
      "224.0.0.1",
      "240.0.0.1",
      "255.255.255.255",
    ]) {
      expect(isNonPublicIp(ip), ip).toBe(true);
    }
  });

  it("flags non-public IPv6 including IPv4-mapped forms", () => {
    for (const ip of [
      "::1",
      "::",
      "fd00::1",
      "fe80::1",
      "feb1::1",
      "ff02::1",
      "2001:db8::1",
      "::ffff:10.0.0.1",
      "::ffff:127.0.0.1",
    ]) {
      expect(isNonPublicIp(ip), ip).toBe(true);
    }
  });

  it("allows ordinary public addresses", () => {
    for (const ip of [
      "93.184.216.34",
      "8.8.8.8",
      "172.32.0.1",
      "11.0.0.1",
      "2606:4700:4700::1111",
      "2001:4860:4860::8888",
      "::ffff:8.8.8.8",
    ]) {
      expect(isNonPublicIp(ip), ip).toBe(false);
    }
  });
});

describe("secure provider fetch (issue #32)", () => {
  it("forces manual redirect handling and follows same-host redirects", async () => {
    const seenRedirects: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seenRedirects.push(String(init?.redirect ?? ""));
      const url = String(input);
      if (url.includes("/old")) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://api.example.test/v1/chat/completions" },
        });
      }
      return new Response("ok", { status: 200 });
    }) as typeof fetch;

    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test"],
      fetchImpl,
    });
    const response = await secureFetch("https://api.example.test/v1/old", { method: "POST" });

    expect(response.status).toBe(200);
    expect(seenRedirects).toEqual(["manual", "manual"]);
  });

  it("rejects redirects to non-allowlisted and private hosts before following", async () => {
    const fetchImpl = (async () =>
      new Response(null, {
        status: 302,
        headers: { location: "https://169.254.169.254/latest/meta-data" },
      })) as typeof fetch;

    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test", "169.254.169.254"],
      fetchImpl,
    });

    // Even allowlisted, the metadata IP literal is non-public.
    await expect(secureFetch("https://api.example.test/v1/chat", {})).rejects.toThrow(
      /non-public address/,
    );
  });

  it("rejects cross-host redirects outside the allowlist", async () => {
    const fetchImpl = (async () =>
      new Response(null, {
        status: 307,
        headers: { location: "https://evil.example.test/steal" },
      })) as typeof fetch;

    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test"],
      fetchImpl,
    });

    await expect(secureFetch("https://api.example.test/v1/chat", {})).rejects.toThrow(/allowlist/);
  });

  it("rejects direct requests to non-public IP literals and http URLs", async () => {
    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test", "10.0.0.5"],
      fetchImpl: (async () => new Response("never", { status: 200 })) as typeof fetch,
    });

    await expect(secureFetch("https://10.0.0.5/x", {})).rejects.toThrow(/non-public address/);
    await expect(secureFetch("http://api.example.test/x", {})).rejects.toThrow(/https/);
    await expect(secureFetch("https://other.example.test/x", {})).rejects.toThrow(/allowlist/);
  });

  it("rejects hostnames the resolver reports as non-public", async () => {
    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test"],
      fetchImpl: (async () => new Response("never", { status: 200 })) as typeof fetch,
      resolvePublic: async () => false,
    });

    await expect(secureFetch("https://api.example.test/x", {})).rejects.toThrow(
      /non-public address/,
    );
  });

  it("rejects bracketed IPv6 literals in non-public ranges (issue #49)", async () => {
    expect(normalizeHostname("[::1]")).toBe("::1");
    expect(isNonPublicIp("[::1]")).toBe(true);
    expect(isNonPublicIp("[fe80::1]")).toBe(true);
    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["[::1]", "api.example.test"],
      fetchImpl: (async () => new Response("never", { status: 200 })) as typeof fetch,
    });
    await expect(secureFetch("https://[::1]/x", {})).rejects.toThrow(/non-public address/);
  });

  it("default DNS resolver fails closed on private/mixed/failed lookups (issue #49)", async () => {
    const lookupReturning = (addresses: string[]) => async () =>
      addresses.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));
    await expect(
      resolvePublicHostname("api.example.test", lookupReturning(["93.184.216.34"])),
    ).resolves.toBe(true);
    await expect(
      resolvePublicHostname("api.example.test", lookupReturning(["169.254.169.254"])),
    ).resolves.toBe(false);
    await expect(
      resolvePublicHostname("api.example.test", lookupReturning(["93.184.216.34", "127.0.0.1"])),
    ).resolves.toBe(false);
    await expect(resolvePublicHostname("api.example.test", lookupReturning([]))).resolves.toBe(
      false,
    );
    await expect(
      resolvePublicHostname("api.example.test", async () => {
        throw new Error("ENOTFOUND");
      }),
    ).resolves.toBe(false);
  });

  it("refuses cross-host redirects outright (security review 2026-12-23)", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get("authorization"));
      const url = String(input);
      if (url.includes("api.example.test")) {
        return new Response(null, {
          status: 307,
          headers: { location: "https://fallback.example.test/v1/chat" },
        });
      }
      return new Response("ok", { status: 200 });
    }) as typeof fetch;
    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test", "fallback.example.test"],
      fetchImpl,
    });
    await expect(
      secureFetch("https://api.example.test/v1/chat", {
        method: "POST",
        headers: { Authorization: "Bearer test-secret", "Content-Type": "application/json" },
        body: "{}",
      }),
    ).rejects.toThrow(/different host refused/);
    expect(seen).toHaveLength(1);
  });

  it("caps redirect chains", async () => {
    const fetchImpl = (async () =>
      new Response(null, {
        status: 302,
        headers: { location: "https://api.example.test/again" },
      })) as typeof fetch;

    const secureFetch = createSecureProviderFetch({
      allowedHosts: ["api.example.test"],
      fetchImpl,
      maxRedirects: 2,
    });

    await expect(secureFetch("https://api.example.test/start", {})).rejects.toThrow(
      /Too many redirects/,
    );
  });
});

describe("OpenAI-compatible adapter with local mock fetch", () => {
  it("streams deltas, usage, and finish from an SSE response", async () => {
    const seen: { url: string; authorization: string | null } = { url: "", authorization: null };

    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.url = String(input);
      seen.authorization = new Headers(init?.headers).get("authorization");

      const encoder = new TextEncoder();
      const body = new ReadableStream({
        start(controller) {
          const lines = [
            `data: ${JSON.stringify({ id: "chatcmpl-1", object: "chat.completion.chunk", created: 0, model: "test-model", choices: [{ index: 0, delta: { role: "assistant", content: "Hel" }, finish_reason: null }] })}\n\n`,
            `data: ${JSON.stringify({ id: "chatcmpl-1", object: "chat.completion.chunk", created: 0, model: "test-model", choices: [{ index: 0, delta: { content: "lo" }, finish_reason: null }] })}\n\n`,
            `data: ${JSON.stringify({ id: "chatcmpl-1", object: "chat.completion.chunk", created: 0, model: "test-model", choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 } })}\n\n`,
            "data: [DONE]\n\n",
          ];
          for (const line of lines) controller.enqueue(encoder.encode(line));
          controller.close();
        },
      });

      return new Response(body, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }) as typeof fetch;

    const adapter = createOpenAICompatibleAdapter({ ...CONFIG, fetchImpl });
    const events = await collect(adapter);

    expect(seen.url).toContain("https://api.example.test/v1/chat/completions");
    expect(seen.authorization).toBe("Bearer test-key-value");

    const text = events
      .filter((e) => e.type === "delta")
      .map((e) => (e.type === "delta" ? e.text : ""))
      .join("");
    expect(text).toBe("Hello");
    expect(events.at(-1)).toEqual({ type: "finish", reason: "stop" });
    expect(events.some((e) => e.type === "usage")).toBe(true);
  });

  it("normalizes an upstream 401 without leaking the secret", async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({ error: { message: "Invalid API key: sk-live-secret-value" } }),
        {
          status: 401,
          headers: { "content-type": "application/json" },
        },
      )) as typeof fetch;

    const adapter = createOpenAICompatibleAdapter({ ...CONFIG, fetchImpl });
    const events = await collect(adapter);
    const last = events.at(-1);

    expect(last?.type).toBe("error");
    if (last?.type === "error") {
      expect(last.error.code).toBe("authentication_failed");
      expect(last.error.message).not.toContain("sk-live-secret-value");
    }
  });
});
