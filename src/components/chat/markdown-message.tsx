"use client";

import { memo, useEffect, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { codeToHtml } from "shiki";
import { Check, Copy } from "lucide-react";

import { useTheme } from "@/lib/theme/theme-provider";

/**
 * Safe Markdown rendering for assistant responses (MN-P03-005, ADR-009):
 * - Raw HTML is never rendered (react-markdown default without rehype-raw).
 * - URLs are allowlist-transformed (http/https/mailto/tel/relative);
 *   `javascript:`, `data:`, `vbscript:` etc. are dropped.
 * - Remote images from model output are not rendered.
 * - Code blocks are highlighted with Shiki (generated HTML only; the
 *   source text is escaped by Shiki) with a copy button.
 */

const SAME_ORIGIN_BASE = "http://localhost";

/** Issue #80: Shiki highlight debounce while streaming. */
export const HIGHLIGHT_DEBOUNCE_MS = 250;

/**
 * Allowlist-transform a URL from model output (issue #24).
 *
 * Relative inputs are resolved against a dummy same-origin base and
 * kept only when the resolution stays on that origin. This rejects
 * protocol-relative tricks (`//evil.example`, `/\evil.example`,
 * `\\evil.example`) that browsers would otherwise resolve
 * cross-origin if returned unchanged. Absolute URLs are kept only
 * for http/https/mailto/tel.
 */
export function safeUrl(url: string | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  const isRelative =
    trimmed.startsWith("/") ||
    trimmed.startsWith("\\") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../") ||
    trimmed.startsWith("?");
  if (isRelative) {
    try {
      const resolved = new URL(trimmed, SAME_ORIGIN_BASE);
      return resolved.origin === SAME_ORIGIN_BASE ? trimmed : "";
    } catch {
      return "";
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    return "";
  }
  return "";
}

/** True for absolute http(s) URLs, however cased or backslashed (issue #24). */
function isExternalHttpUrl(url: string): boolean {
  try {
    const protocol = new URL(url).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function languageFromClassName(className?: string): string {
  const match = /language-([\w-]+)/.exec(className ?? "");
  return match?.[1] ?? "text";
}

function CodeBlock({ text, language }: { text: string; language: string }) {
  const { resolvedTheme } = useTheme();
  const [highlighted, setHighlighted] = useState<{ text: string; html: string } | null>(null);
  const html = highlighted && highlighted.text === text ? highlighted.html : null;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const theme = resolvedTheme === "dark" ? "github-dark" : "github-light";

    // Issue #80: debounce highlighting — during streaming `text`
    // changes per token; re-highlighting the whole block each time
    // is wasted work and visible jank. Plain <pre> shows meanwhile
    // (previous html is cleared when text diverges below).
    const timer = window.setTimeout(() => {
      codeToHtml(text, { lang: language, theme })
        .then((result) => {
          if (!cancelled) setHighlighted({ text, html: result });
        })
        .catch(() => {
          if (!cancelled) setHighlighted(null);
        });
    }, HIGHLIGHT_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text, language, resolvedTheme]);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable.
    }
  }

  return (
    <figure className="my-3 overflow-hidden rounded-lg border border-border bg-muted/50">
      <figcaption className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <span className="text-xs font-medium text-muted-foreground">{language}</span>
        <button
          type="button"
          onClick={onCopy}
          aria-label={copied ? "Code copied" : "Copy code"}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          {copied ? (
            <Check aria-hidden className="size-3.5" />
          ) : (
            <Copy aria-hidden className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </figcaption>
      {html ? (
        // Shiki-generated markup: source text is escaped by Shiki.
        <div
          className="overflow-x-auto text-sm [&>pre]:m-0 [&>pre]:bg-transparent [&>pre]:p-3"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="overflow-x-auto p-3 text-sm">
          <code>{text}</code>
        </pre>
      )}
    </figure>
  );
}

function textFromChildren(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(textFromChildren).join("");
  return "";
}

export const MarkdownMessage = memo(function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="text-sm leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrl}
        components={{
          p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
          h1: ({ children }) => <h1 className="mb-2 mt-4 text-xl font-semibold">{children}</h1>,
          h2: ({ children }) => <h2 className="mb-2 mt-4 text-lg font-semibold">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-1.5 mt-3 text-base font-semibold">{children}</h3>,
          h4: ({ children }) => <h4 className="mb-1.5 mt-3 text-sm font-semibold">{children}</h4>,
          ul: ({ children }) => <ul className="my-2 list-disc pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal pl-5">{children}</ol>,
          li: ({ children }) => <li className="my-1">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-border pl-3 text-muted-foreground">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => {
            const safe = safeUrl(href);
            if (!safe) return <span>{children}</span>;
            const external = isExternalHttpUrl(safe);
            return (
              <a
                href={safe}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="text-primary underline-offset-4 hover:underline"
              >
                {children}
              </a>
            );
          },
          // Remote images from model output are not rendered (ADR-009).
          img: () => null,
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-border px-2 py-1 text-left font-medium">{children}</th>
          ),
          td: ({ children }) => <td className="border border-border px-2 py-1">{children}</td>,
          hr: () => <hr className="my-3 border-border" />,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const text = textFromChildren(children).replace(/\n$/, "");
            const isBlock = /language-/.test(className ?? "") || text.includes("\n");
            if (!isBlock) {
              return (
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
                  {children}
                </code>
              );
            }
            return <CodeBlock text={text} language={languageFromClassName(className)} />;
          },
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
