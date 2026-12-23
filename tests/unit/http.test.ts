import { describe, expect, it } from "vitest";

import { HttpError, isJsonMediaType, readJsonBody } from "@/lib/api/http";

describe("isJsonMediaType (issue #15)", () => {
  it("accepts application/json with optional parameters", () => {
    expect(isJsonMediaType("application/json")).toBe(true);
    expect(isJsonMediaType("application/json; charset=utf-8")).toBe(true);
    expect(isJsonMediaType("Application/JSON")).toBe(true);
  });

  it("rejects missing and non-JSON media types", () => {
    expect(isJsonMediaType(null)).toBe(false);
    expect(isJsonMediaType(undefined)).toBe(false);
    expect(isJsonMediaType("")).toBe(false);
    expect(isJsonMediaType("text/plain")).toBe(false);
    expect(isJsonMediaType("application/x-www-form-urlencoded")).toBe(false);
  });
});

describe("readJsonBody media-type enforcement (issue #15)", () => {
  function requestWith(body: string | null, contentType?: string): Request {
    return new Request("http://localhost/api/test", {
      method: "POST",
      headers: contentType ? { "content-type": contentType } : undefined,
      body: body ?? undefined,
    });
  }

  it("parses a JSON body declared as application/json", async () => {
    await expect(readJsonBody(requestWith('{"a":1}', "application/json"))).resolves.toEqual({
      a: 1,
    });
    await expect(
      readJsonBody(requestWith('{"a":2}', "application/json; charset=utf-8")),
    ).resolves.toEqual({ a: 2 });
  });

  it("rejects a non-empty body sent as text/plain with 415", async () => {
    const error = await readJsonBody(requestWith('{"a":1}', "text/plain")).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(415);
    expect((error as HttpError).code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("rejects a non-empty body with no Content-Type with 415", async () => {
    await expect(readJsonBody(requestWith('{"a":1}'))).rejects.toMatchObject({
      status: 415,
    });
  });

  it("still tolerates an empty body without a JSON media type", async () => {
    await expect(readJsonBody(requestWith(null))).resolves.toEqual({});
    await expect(readJsonBody(requestWith("", "text/plain"))).resolves.toEqual({});
  });
});

describe("readJsonBody streaming cap (issue #59)", () => {
  it("rejects an oversized chunked body with 413 without Content-Length", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"a":"' + "x".repeat(5000)));
        controller.enqueue(new TextEncoder().encode('"}'));
        controller.close();
      },
    });
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      // @ts-expect-error duplex required by Node fetch for stream bodies
      duplex: "half",
    });
    await expect(readJsonBody(request, 1024)).rejects.toMatchObject({ status: 413 });
  });

  it("still parses a body exactly at the cap", async () => {
    const body = JSON.stringify({ a: "x".repeat(100) });
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    await expect(readJsonBody(request, body.length)).resolves.toEqual({ a: "x".repeat(100) });
  });
});
