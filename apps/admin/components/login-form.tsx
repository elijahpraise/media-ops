"use client";

import { startTransition, useActionState, useState } from "react";
import { CircleAlert, Eye, EyeOff, LoaderCircle, Lock, Mail, ShieldCheck, type LucideIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, type LoginState } from "@/lib/auth-actions";
import { cn } from "@/lib/utils";

type Props = { passwordEnabled: boolean; emailMode: boolean; accessEnabled: boolean };

/** 36px controls on desktop, 44px touch targets on mobile. */
const ctl = "h-control-mobile md:h-control";

function Field({ id, label, icon: Icon, error, children }: { id: string; label: string; icon: LucideIcon; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-sm leading-4 font-semibold">{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-xs text-destructive-text">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground" role="separator">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function LoginForm({ passwordEnabled, emailMode, accessEnabled }: Props) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  const [redirecting, setRedirecting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const locked = Boolean(state?.locked);
  const inactive = pending || locked;

  const accessButton = accessEnabled && (
    <Button
      type="button"
      variant={passwordEnabled ? "outline" : "default"}
      className={cn(ctl, "w-full")}
      disabled={pending || locked || redirecting}
      onClick={() => {
        setRedirecting(true);
        // Full navigation on purpose: Cloudflare Access intercepts the request at the edge.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      }}
    >
      {redirecting ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}
      {redirecting ? "Redirecting to Cloudflare Access…" : "Continue with Cloudflare Access"}
    </Button>
  );

  return (
    <>
      {state?.error && (
        <Alert variant="destructive">
          {locked ? <Lock /> : <CircleAlert />}
          <AlertTitle>{state.error.title}</AlertTitle>
          <AlertDescription>{state.error.body}</AlertDescription>
        </Alert>
      )}

      {passwordEnabled ? (
        <form
          className="flex flex-1 flex-col gap-6"
          // Submitting by hand (not `action=`) keeps the typed values after a failed attempt;
          // React resets uncontrolled fields after a form action finishes.
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => action(data));
          }}
        >
          <fieldset disabled={inactive} className={cn("grid gap-4 transition-opacity", inactive && "opacity-50")}>
            {emailMode && (
              <Field id="email" label="Email" icon={Mail}>
                <Input id="email" name="email" type="email" required autoComplete="username" placeholder="you@example.com"
                  defaultValue={state?.email} autoFocus className={cn(ctl, "pl-9 disabled:opacity-100")} />
              </Field>
            )}
            <Field id="password" label="Password" icon={Lock} error={state?.passwordError}>
              <Input id="password" name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password"
                placeholder="Enter your password" autoFocus={!emailMode}
                aria-invalid={state?.passwordError ? true : undefined}
                aria-describedby={state?.passwordError ? "password-error" : undefined}
                className={cn(ctl, "pr-11 pl-9 disabled:opacity-100 md:pr-10")} />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-control text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:w-10"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </Field>
          </fieldset>

          {/* Mobile: pushes the actions to the bottom of the screen. */}
          <div className="flex-1 md:hidden" aria-hidden />

          <div className="grid gap-4">
            <Button type="submit" className={cn(ctl, "w-full")} disabled={inactive}>
              {pending && <LoaderCircle className="animate-spin" />}
              {pending ? "Signing in…" : "Sign in"}
            </Button>
            {accessEnabled && <Divider />}
            {accessButton}
          </div>
        </form>
      ) : accessEnabled ? (
        <div className="flex flex-1 flex-col justify-end">{accessButton}</div>
      ) : (
        <p className="text-sm text-muted-foreground">Sign-in isn&apos;t configured yet. Set ADMIN_PASSWORD and SESSION_SECRET, or Cloudflare Access.</p>
      )}
    </>
  );
}
