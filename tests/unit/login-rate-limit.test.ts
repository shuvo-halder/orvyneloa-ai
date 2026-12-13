import { describe, expect, it } from "vitest";

import { resolveLoginIdentifiers } from "@/lib/security/login-rate-limit";
import { parseTrustedProxyIps } from "@/lib/validation/env";

describe("resolveLoginIdentifiers (issue #12)", () => {
  it("email bucket is IP-independent: rotating spoofed IPs changes nothing", () => {
    const spoofedA = resolveLoginIdentifiers({
      email: "Owner@Example.com ",
      trustedProxyEnabled: false,
      resolvedIp: "203.0.113.1",
    });
    const spoofedB = resolveLoginIdentifiers({
      email: "owner@example.com",
      trustedProxyEnabled: false,
      resolvedIp: "198.51.100.99",
    });

    expect(spoofedA.emailIdentifier).toBe("owner@example.com");
    expect(spoofedB.emailIdentifier).toBe("owner@example.com");
    // Without trusted proxies the resolved IP is ignored entirely.
    expect(spoofedA.ipIdentifier).toBe("direct");
    expect(spoofedB.ipIdentifier).toBe("direct");
  });

  it("uses the resolved IP only in trusted-proxy mode", () => {
    expect(
      resolveLoginIdentifiers({
        email: "a@b.co",
        trustedProxyEnabled: true,
        resolvedIp: "203.0.113.7",
      }).ipIdentifier,
    ).toBe("203.0.113.7");
    expect(
      resolveLoginIdentifiers({
        email: "a@b.co",
        trustedProxyEnabled: true,
        resolvedIp: null,
      }).ipIdentifier,
    ).toBe("direct");
  });

  it("returns null email identifier for blank emails", () => {
    expect(
      resolveLoginIdentifiers({ email: "  ", trustedProxyEnabled: false, resolvedIp: null })
        .emailIdentifier,
    ).toBeNull();
  });
});

describe("parseTrustedProxyIps", () => {
  it("parses comma-separated CIDRs and ignores empties", () => {
    expect(parseTrustedProxyIps("10.0.0.0/8, 172.16.0.1,")).toEqual(["10.0.0.0/8", "172.16.0.1"]);
    expect(parseTrustedProxyIps("")).toEqual([]);
    expect(parseTrustedProxyIps(undefined)).toEqual([]);
  });
});
