import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MarkdownMessage, safeUrl } from "@/components/chat/markdown-message";
import { ThemeProvider } from "@/lib/theme/theme-provider";

function render(content: string): string {
  return renderToString(
    <ThemeProvider>
      <MarkdownMessage content={content} />
    </ThemeProvider>,
  );
}

describe("safeUrl (issue #24)", () => {
  it("rejects protocol-relative and backslash cross-origin tricks", () => {
    expect(safeUrl("//evil.example/phish")).toBe("");
    expect(safeUrl("/\\evil.example/phish")).toBe("");
    expect(safeUrl("\\\\evil.example/phish")).toBe("");
    // A single leading backslash resolves as a same-origin PATH
    // (verified: new URL("\\evil.example", base) stays on the base
    // origin), so the origin check correctly lets it through.
    expect(safeUrl("\\evil.example")).toBe("\\evil.example");
  });

  it("keeps genuine same-origin relative URLs", () => {
    expect(safeUrl("/settings")).toBe("/settings");
    expect(safeUrl("/c/abc?x=1#frag")).toBe("/c/abc?x=1#frag");
    expect(safeUrl("./sibling")).toBe("./sibling");
    expect(safeUrl("../parent")).toBe("../parent");
    expect(safeUrl("#section")).toBe("#section");
    expect(safeUrl("?q=1")).toBe("?q=1");
  });

  it("keeps allowlisted absolute schemes and drops dangerous ones", () => {
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeUrl("HTTP://EXAMPLE.COM")).toBe("HTTP://EXAMPLE.COM");
    expect(safeUrl("mailto:a@example.com")).toBe("mailto:a@example.com");
    expect(safeUrl("tel:+15551234")).toBe("tel:+15551234");
    expect(safeUrl("javascript:alert(1)")).toBe("");
    expect(safeUrl("data:text/html,hi")).toBe("");
    expect(safeUrl("vbscript:hi")).toBe("");
    expect(safeUrl("")).toBe("");
    expect(safeUrl(undefined)).toBe("");
    expect(safeUrl("plain-relative-no-slash")).toBe("");
  });
});

describe("MarkdownMessage safety (MN-P03-005)", () => {
  it("renders basic markdown", () => {
    const html = render("Hello **bold** and `code`.");
    expect(html).toContain("<strong");
    expect(html).toContain("bold");
    expect(html).toContain("<code");
  });

  it("does not render raw script HTML from model output", () => {
    const html = render('safe <script>alert("xss")</script> text');
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("alert");
  });

  it("blocks javascript: links", () => {
    const html = render("[click](javascript:alert(1))");
    expect(html).not.toContain('href="javascript:');
  });

  it("keeps safe https links with rel protection", () => {
    const html = render("[site](https://example.com)");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("blocks protocol-relative links from model output (issue #24)", () => {
    const html = render("[click](//evil.example/phish)");
    expect(html).not.toContain('href="//evil.example');
    expect(html).not.toContain("evil.example");
    expect(html).toContain("click"); // link text survives as plain text
  });

  it("keeps same-origin relative links same-tab without rel", () => {
    const html = render("[settings](/settings)");
    expect(html).toContain('href="/settings"');
    expect(html).not.toContain('target="_blank"');
  });

  it("does not render remote images", () => {
    const html = render("![tracker](https://example.com/pixel.png)");
    expect(html).not.toContain("<img");
  });

  it("renders code fences with a copy affordance and escaped content", () => {
    const html = render('```ts\nconst x = "<b>hi</b>";\n```');
    expect(html).toContain("Copy code");
    expect(html).toContain("&lt;b&gt;hi&lt;/b&gt;");
    expect(html).not.toContain("<b>hi</b>");
  });
});
