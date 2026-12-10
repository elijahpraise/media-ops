"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, type LoginState } from "@/lib/auth-actions";
import { cn } from "@/lib/utils";

type Props = { passwordEnabled: boolean; emailMode: boolean; accessEnabled: boolean };

export function LoginForm({ passwordEnabled, emailMode, accessEnabled }: Props) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  const [redirecting, setRedirecting] = useState(false);
  const ctl = "h-touch md:h-control-lg";

  return (
    <div className="grid gap-4">
      {state?.error && (
        <div role="alert" className="grid gap-0.5 rounded-lg border border-destructive bg-destructive-soft p-3">
          <p className="flex items-center gap-2 text-sm font-medium text-destructive"><AlertCircle className="size-4 shrink-0" />{state.error.title}</p>
          <p className="pl-6 text-xs text-foreground/80">{state.error.body}</p>
        </div>
      )}

      {accessEnabled && (
        <Button type="button" className={ctl} disabled={redirecting} onClick={() => { setRedirecting(true); window.location.href = "/"; }}>
          {redirecting ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
          {redirecting ? "Redirecting to Cloudflare Access…" : "Continue with Cloudflare Access"}
        </Button>
      )}

      {accessEnabled && passwordEnabled && (
        <div className="flex items-center gap-3 text-2xs tracking-caps text-subtle-foreground uppercase" role="separator">
          <span className="h-px flex-1 bg-border" />or use {emailMode ? "email" : "password"}<span className="h-px flex-1 bg-border" />
        </div>
      )}

      {passwordEnabled && (
        <form action={action} className="grid gap-4">
          {emailMode && (
            <div className="grid gap-1.5">
              <Label htmlFor="email" className="text-sm font-medium">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="username" placeholder="you@example.com"
                defaultValue={state?.email} autoFocus className={ctl} />
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="password" className="text-sm font-medium">Password</Label>
            <Input id="password" name="password" type="password" required autoComplete="current-password" autoFocus={!emailMode}
              aria-invalid={!!state?.passwordError} aria-describedby={state?.passwordError ? "password-error" : undefined}
              className={cn(ctl, state?.passwordError && "border-destructive")} />
            {state?.passwordError && (
              <p id="password-error" className="flex items-center gap-1 text-xs text-destructive"><AlertCircle className="size-3" />{state.passwordError}</p>
            )}
          </div>
          <Button type="submit" variant={accessEnabled ? "secondary" : "default"} className={ctl} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {pending ? "Signing in…" : emailMode ? "Sign in with email" : "Sign in"}
          </Button>
        </form>
      )}

      {!passwordEnabled && !accessEnabled && (
        <p className="text-sm text-muted-foreground">Sign-in isn&apos;t configured yet. Set ADMIN_PASSWORD and SESSION_SECRET, or Cloudflare Access.</p>
      )}
    </div>
  );
}
