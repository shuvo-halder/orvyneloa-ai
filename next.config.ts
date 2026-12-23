import type { NextConfig } from "next";

/**
 * Security headers (issue #41, MN-P07-001 release review).
 *
 * Applied to every route so protection holds even without the Nginx
 * edge (nginx/orvyneloa.conf repeats them for defense in depth).
 * CSP keeps 'unsafe-inline' for script/style because Next.js injects
 * inline bootstrap scripts and the theme bootstrap is inline; a
 * nonce-based policy is a future hardening step. Development adds
 * 'unsafe-eval' because React dev mode requires eval() for error
 * reconstruction (live-E2E finding, issue #33); production does not.
 * frame-ancestors
 * 'none' + X-Frame-Options DENY: the single-user workspace must
 * never be framed. HSTS is production-only (it would poison local
 * http development) and only meaningful behind the HTTPS edge.
 */
const isProduction = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Standalone output for the production Docker image (issue #43):
  // .next/standalone contains a minimal server + traced dependencies.
  output: "standalone",
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
