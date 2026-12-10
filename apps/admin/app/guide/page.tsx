import { requireUser } from "@/lib/access";
import { env } from "@/lib/kv";
import { AppShell } from "@/components/app-shell";
import { shellProps } from "@/lib/shell";
import { MobileBar } from "@/components/app-shell";
import { CodeBlock } from "@/components/code-block";

export const metadata = { title: "Developer guide · Media Ops" };

export default async function GuidePage() {
  const user = await requireUser();
  const base = env().WORKER_URL.replace(/\/$/, "");

  const sign = `const res = await fetch("${base}/api/sign", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "<scheme> <user-token>", // forwarded as-is to the tenant's backend URL
  },
  body: JSON.stringify({
    company_id: "c8392b1a-8291-4bcf",
    folder: "user_receipts",
    transformation: "w_500,c_limit",
    upload_preset: "my_preset", // optional
    public_id: "custom-name",   // optional
  }),
});
const { signature, timestamp, api_key, cloud_name, upload_preset } = await res.json();`;

  const upload = `const form = new FormData();
form.append("file", file);
form.append("api_key", api_key);
form.append("timestamp", String(timestamp));
form.append("signature", signature);
form.append("folder", "user_receipts");
form.append("transformation", "w_500,c_limit");
if (upload_preset) form.append("upload_preset", upload_preset);

await fetch(\`https://api.cloudinary.com/v1_1/\${cloud_name}/auto/upload\`, {
  method: "POST",
  body: form,
});`;

  return (
    <AppShell {...(await shellProps(user))}>
      <article className="mx-auto max-w-prose px-4 pb-6 md:px-8 md:py-10">
        <MobileBar title="Developer guide" />
        <h1 className="text-3xl font-semibold tracking-tight">Developer guide</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Sign an upload at the edge, then upload straight to Cloudinary. Your Cloudinary secret never reaches the browser.
        </p>

        <div className="mt-6 rounded-lg border border-primary bg-primary-soft p-4 text-sm text-primary-soft-foreground">
          The <code className="font-mono text-xs">Authorization</code> header you send is forwarded to the tenant&apos;s backend validation URL.
          Only a <code className="font-mono text-xs">200</code> response lets the request through.
        </div>

        <section className="mt-10 space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">1. Request a signature</h2>
          <p className="text-sm text-muted-foreground">
            <span className="rounded-sm bg-primary-soft px-1.5 py-0.5 font-mono text-2xs font-bold text-primary-soft-foreground">POST</span>{" "}
            <code className="font-mono text-xs">{base}/api/sign</code>
          </p>
          <CodeBlock title="sign.ts" code={sign} />
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">2. Upload to Cloudinary</h2>
          <CodeBlock title="upload.ts" code={upload} />
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">Deleting an asset</h2>
          <p className="text-sm text-muted-foreground">
            <span className="rounded-sm bg-primary-soft px-1.5 py-0.5 font-mono text-2xs font-bold text-primary-soft-foreground">POST</span>{" "}
            <code className="font-mono text-xs">{base}/api/delete</code> uses the same headers. Body:{" "}
            <code className="font-mono text-xs">{"{ company_id, public_id, resource_type? }"}</code>, where resource_type is
            image (default), raw or video.
          </p>
        </section>
      </article>
    </AppShell>
  );
}
