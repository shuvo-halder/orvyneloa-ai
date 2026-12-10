import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MarkdownMessage } from "@/components/chat/markdown-message";
import { ThemeProvider } from "@/lib/theme/theme-provider";

function render(content: string): string {
  return renderToString(
    <ThemeProvider>
      <MarkdownMessage content={content} />
    </ThemeProvider>,
  );
}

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
