import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { loginConfig } from "@/lib/auth-config";
import { env } from "@/lib/kv";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export const metadata = { title: "Sign in · Media Ops" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const secret = env().SESSION_SECRET;
  if (secret && (await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value, secret))) redirect("/");

  const { passwordEnabled, emailMode, accessEnabled } = loginConfig();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-2.5">
        <div className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">M</div>
        <span className="text-base font-semibold tracking-tight">Media Ops</span>
      </div>

      <div className="w-full max-w-[380px] rounded-xl border bg-card p-7">
        <div className="mb-5">
          <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Operators only.</p>
        </div>
        <LoginForm passwordEnabled={passwordEnabled} emailMode={emailMode} accessEnabled={accessEnabled} />
      </div>

      <p className="max-w-[380px] text-center text-xs text-subtle-foreground">
        {accessEnabled ? "Protected by Cloudflare Access · " : ""}Sessions last 12 h
        <span className="hidden sm:inline"> · Sign-ins are audit-logged</span>
      </p>
    </div>
  );
}
