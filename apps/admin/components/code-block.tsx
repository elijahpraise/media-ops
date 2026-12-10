import { CopyButton } from "@/components/copy-button";

export function CodeBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex h-10 items-center justify-between border-b px-4">
        <span className="font-mono text-xs text-subtle-foreground">{title}</span>
        <CopyButton value={code} label={`Copy ${title}`} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-5 text-syn-plain"><code>{code}</code></pre>
    </div>
  );
}
