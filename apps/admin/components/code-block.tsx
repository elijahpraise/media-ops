import { FileCode } from "lucide-react";
import { CopyButton } from "@/components/copy-button";

const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*')|\b(const|let|await|async|if|else|throw|new|return|function|JSON|String)\b/g;

/** Minimal TS highlighter: comments, strings and a few keywords, matching the design's four code colours. */
function highlight(line: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const cls = m[1] ? "text-code-comment" : m[2] ? "text-code-string" : "text-code-keyword";
    out.push(<span key={m.index} className={cls}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

/** Design: "Code Block". Always dark, with a title bar, line numbers and a Copy button. */
export function CodeBlock({ title, code }: { title: string; code: string }) {
  const lines = code.split("\n");
  return (
    <div className="overflow-hidden rounded-card border border-code-border bg-code-bg">
      <div className="flex h-13 items-center gap-2 border-b border-code-border bg-code-surface pr-1 pl-4 md:h-10 md:pr-2">
        <FileCode className="size-3.5 shrink-0 text-code-muted" />
        <span className="flex-1 truncate font-mono text-xs text-code-text">{title}</span>
        <CopyButton
          value={code}
          label={`Copy ${title}`}
          toastTitle="Code copied"
          style="label"
          className="h-11 gap-1.5 border-code-control-border bg-code-control px-2 font-semibold text-code-text hover:border-code-control-border hover:bg-code-control-border md:h-7 [&_svg]:text-code-muted"
        />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-sm leading-5 text-code-base">
        <code className="flex min-w-max flex-col gap-1">
          {lines.map((line, i) => (
            <span key={i} className="flex h-5">
              <span aria-hidden className="w-7 shrink-0 text-code-line-no select-none">{i + 1}</span>
              <span>{highlight(line)}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
