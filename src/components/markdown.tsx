import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function inlineNodes(text: string, key: string): ReactNode[] {
  const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const id = `${key}-${index++}`;
    if (token.startsWith("`")) {
      nodes.push(
        <code key={id} className="rounded-sm bg-subtle px-1 font-mono">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**")) {
      nodes.push(
        <strong key={id} className="font-medium">
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      const label = token.slice(1, token.indexOf("]"));
      const href = token.slice(token.indexOf("(") + 1, -1);
      nodes.push(
        <a
          key={id}
          href={href}
          target="_blank"
          rel="noreferrer"
          className="underline decoration-line-strong underline-offset-4"
        >
          {label}
        </a>,
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative my-3 overflow-hidden rounded-md bg-subtle">
      <button
        type="button"
        className="absolute top-2 right-2 inline-flex size-9 items-center justify-center rounded-sm text-muted hover:bg-elevated hover:text-fg"
        aria-label={copied ? "Copied" : "Copy code"}
        onClick={() => {
          void navigator.clipboard.writeText(code).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1200);
          });
        }}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
      <pre className="overflow-x-auto p-4 pr-12 font-mono text-sm leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.split(/```/);
  return (
    <div className="text-pretty">
      {blocks.map((block, index) => {
        if (index % 2 === 1) {
          const nl = block.indexOf("\n");
          const code = (nl === -1 ? block : block.slice(nl + 1)).replace(/\n$/, "");
          return <CodeBlock key={index} code={code} />;
        }
        const lines = block.split("\n");
        const nodes: ReactNode[] = [];
        let list: string[] = [];
        const flush = (key: string) => {
          if (list.length === 0) return;
          nodes.push(
            <ul key={key} className="my-2 list-disc space-y-1 pl-5">
              {list.map((item, itemIndex) => (
                <li key={itemIndex}>{inlineNodes(item, `${key}-${itemIndex}`)}</li>
              ))}
            </ul>,
          );
          list = [];
        };
        lines.forEach((line, lineIndex) => {
          const key = `${index}-${lineIndex}`;
          const item = /^(?:[-*]|\d+\.)\s+(.*)/.exec(line);
          if (item) {
            list.push(item[1]);
            return;
          }
          flush(`list-${key}`);
          if (!line.trim()) return;
          if (line.startsWith("### ")) {
            nodes.push(
              <h3 key={key} className="mt-3 mb-1 text-base font-medium">
                {inlineNodes(line.slice(4), key)}
              </h3>,
            );
          } else if (line.startsWith("## ")) {
            nodes.push(
              <h2 key={key} className="mt-3 mb-1 text-lg font-medium">
                {inlineNodes(line.slice(3), key)}
              </h2>,
            );
          } else {
            nodes.push(
              <p key={key} className="my-2 leading-relaxed">
                {inlineNodes(line, key)}
              </p>,
            );
          }
        });
        flush(`list-end-${index}`);
        return <div key={index}>{nodes}</div>;
      })}
    </div>
  );
}
