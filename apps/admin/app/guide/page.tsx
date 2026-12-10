import { AppWindow, BookOpen, ChevronRight, Cloud, Info, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/access";
import { env } from "@/lib/kv";
import { AppShell, MobileBar } from "@/components/app-shell";
import { shellProps } from "@/lib/shell";
import { CodeBlock } from "@/components/code-block";
import { CopyButton } from "@/components/copy-button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Developer guide · Media Ops" };

const EXAMPLE_ID = "3f2a9c1e-5d84-4b6a-9e21-0c7fb7d4a8e3";
const code = (s: string) => <code className="font-mono text-sm">{s}</code>;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl leading-6 font-semibold tracking-[-0.2px]">{title}</h2>
      {children}
    </section>
  );
}

function Paragraph({ children }: { children: React.ReactNode }) {
  return <p className="text-base leading-[1.6] text-muted-foreground">{children}</p>;
}

/** Design: "Endpoint". Method badge, full URL (trimmed from the left on phones) and a copy button. */
function Endpoint({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-2 rounded-control border bg-card p-2">
      <span className="inline-flex h-[22px] shrink-0 items-center rounded-sm bg-primary-soft px-2 font-mono text-xs font-semibold text-primary-soft-foreground">POST</span>
      <span className="min-w-0 flex-1 truncate text-left font-mono text-xs [direction:rtl] md:text-sm">
        <bdi dir="ltr">{url}</bdi>
      </span>
      <CopyButton value={url} label="Copy endpoint URL" toastTitle="URL copied" className="size-11 rounded-control md:size-7 [&_svg]:size-4" />
    </div>
  );
}

const FLOW = [
  { icon: AppWindow, title: "Your app", caption: "Sends file + auth header" },
  { icon: ShieldCheck, title: "Media Ops Worker", caption: "Checks auth, signs params", accent: true },
  { icon: Cloud, title: "Cloudinary", caption: "Receives the file" },
];

function FlowDiagram() {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col md:flex-row md:items-center">
        {FLOW.map(({ icon: Icon, title, caption, accent }, i) => (
          <div key={title} className="contents">
            {i > 0 && (
              <div aria-hidden className="flex h-8 flex-col items-center justify-center md:h-auto md:w-10 md:shrink-0 md:flex-row">
                <span className="h-5 w-px bg-border-strong md:h-px md:w-7" />
                <ChevronRight className="size-3 rotate-90 text-muted-foreground md:rotate-0" />
              </div>
            )}
            <div className={cn("flex flex-1 flex-col gap-2 rounded-control border bg-card p-4", accent && "border-primary")}>
              <p className="flex items-center gap-2 text-sm leading-4 font-semibold">
                <Icon className={cn("size-4", accent ? "text-primary-soft-foreground" : "text-muted-foreground")} /> {title}
              </p>
              <p className="text-xs text-muted-foreground">{caption}</p>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-center text-xs text-muted-foreground">Files go straight to Cloudinary, never through the Worker.</figcaption>
    </figure>
  );
}

const PARAMS = [
  { name: "company_id", desc: "Tenant’s Company ID (UUID)." },
  { name: "public_id", desc: "Asset to delete." },
  { name: "resource_type", optional: true, desc: "image (default), raw or video." },
];

function ParamsTable() {
  const cell = "px-4 py-2 align-top";
  const head = "h-8 px-4 text-left text-xs font-semibold tracking-caps text-muted-foreground uppercase";
  return (
    <div className="overflow-hidden rounded-control border">
      <table className="w-full table-fixed">
        <thead className="bg-card">
          <tr>
            <th className={cn(head, "w-[136px] md:w-[166px]")}>Field</th>
            <th className={cn(head, "hidden w-[122px] md:table-cell")}>Type</th>
            <th className={head}>Description</th>
          </tr>
        </thead>
        <tbody>
          {PARAMS.map((p) => (
            <tr key={p.name} className="border-t">
              <td className={cn(cell, "font-mono text-xs leading-4")}>{p.name}{p.optional && <span className="text-muted-foreground">?</span>}</td>
              <td className={cn(cell, "hidden font-mono text-xs leading-4 text-muted-foreground md:table-cell")}>string</td>
              <td className={cn(cell, "text-sm leading-4 text-muted-foreground")}>{p.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function GuidePage() {
  const user = await requireUser();
  const base = env().WORKER_URL.replace(/\/$/, "");

  const sign = `const res = await fetch(
  "${base}/api/sign",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: \`Bearer \${userToken}\`,
    },
    body: JSON.stringify({
      company_id: "${EXAMPLE_ID}",
      folder: "products/2024",
      transformation: "c_limit,w_2000",
      upload_preset: "signed_default",
      public_id: "sku-1042-front",
    }),
  },
);

if (!res.ok) throw new Error(\`Sign failed: \${res.status}\`);

const { signature, timestamp, api_key, cloud_name } = await res.json();`;

  const upload = `const form = new FormData();
form.append("file", file);
form.append("api_key", api_key);
form.append("timestamp", String(timestamp));
form.append("signature", signature);
// Also append every param you signed: folder, public_id, ...

const upload = await fetch(
  \`https://api.cloudinary.com/v1_1/\${cloud_name}/auto/upload\`,
  { method: "POST", body: form },
);

const asset = await upload.json(); // { secure_url, public_id, ... }`;

  const remove = `await fetch("${base}/api/delete", {
  method: "POST",
  headers: { Authorization: \`Bearer \${userToken}\` },
  body: JSON.stringify({
    company_id: "${EXAMPLE_ID}",
    public_id: "sku-1042-front",
    resource_type: "image", // optional
  }),
});`;

  return (
    <AppShell {...(await shellProps(user))}>
      <div className="px-4 md:px-8">
      <MobileBar title="Developer guide" />
      <article className="mx-auto flex max-w-[688px] flex-col gap-6 pt-2 pb-10 md:gap-8 md:pt-14 md:pb-20">
        <header className="flex flex-col gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-caps text-primary-soft-foreground">
            <BookOpen className="size-3.5" /> Integration
          </p>
          <h1 className="text-3xl leading-tight font-semibold tracking-[-0.4px]">Developer guide</h1>
          <p className="text-md leading-[1.6] text-muted-foreground">
            Sign an upload at the edge, then upload straight to Cloudinary. Your Cloudinary secret never reaches the browser.
          </p>
        </header>

        <div className="flex gap-2 rounded-control border border-primary-border bg-primary-soft px-4 py-3 text-base leading-[1.55]">
          <Info className="mt-[3px] size-4 shrink-0 text-primary-soft-foreground" />
          <p>The {code("Authorization")} header you send is forwarded to the tenant’s backend validation URL. Only a {code("200")} response lets the request through.</p>
        </div>

        <FlowDiagram />

        <Section title="1. Request a signature">
          <Paragraph>Call the Worker from your app with the user’s token. It checks the token with your backend, then signs the upload params with the tenant’s secret.</Paragraph>
          <Endpoint url={`${base}/api/sign`} />
          <CodeBlock title="sign.ts" code={sign} />
        </Section>

        <Section title="2. Upload to Cloudinary">
          <Paragraph>Post the file and the signed values directly to Cloudinary. Send the same params you signed, or the signature won’t match.</Paragraph>
          <CodeBlock title="upload.ts" code={upload} />
        </Section>

        <Section title="Deleting an asset">
          <Paragraph>Removes an asset from the tenant’s Cloudinary account. Same Authorization rules as signing.</Paragraph>
          <Endpoint url={`${base}/api/delete`} />
          <ParamsTable />
          <CodeBlock title="delete.ts" code={remove} />
        </Section>
      </article>
      </div>
    </AppShell>
  );
}
