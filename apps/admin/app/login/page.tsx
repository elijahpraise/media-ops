import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Shield } from "lucide-react";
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
    // Desktop: a centred 380px card. Mobile: no card, brand at the top and the actions pinned to the bottom.
    <div className="flex min-h-dvh flex-col items-center px-6 pt-14 pb-8 md:justify-center md:gap-6 md:p-10">
      <div className="flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-control bg-primary text-xl font-bold tracking-[-1px] text-primary-foreground" aria-hidden>
          M
        </div>
        <span className="text-xl font-bold tracking-[-0.2px]">Media Ops</span>
      </div>

      <main className="flex w-full max-w-[380px] flex-1 flex-col gap-6 pt-10 md:flex-none md:rounded-card md:border md:bg-card md:p-6">
        <div className="grid gap-1.5">
          <h1 className="text-3xl leading-tight font-semibold tracking-[-0.3px]">Sign in</h1>
          <p className="text-base leading-tight text-muted-foreground">Operators only.</p>
        </div>
        <LoginForm passwordEnabled={passwordEnabled} emailMode={emailMode} accessEnabled={accessEnabled} />
      </main>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground md:mt-0">
        <Shield className="size-3 shrink-0" aria-hidden />
        {accessEnabled && !passwordEnabled ? "Protected by Cloudflare Access · " : ""}Sessions last 12 h · Sign-ins are audit-logged
      </p>
    </div>
  );
}
