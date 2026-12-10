"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/kv";
import { allowedEmails } from "@/lib/auth-config";
import { LOCK_MINUTES, MAX_ATTEMPTS, clearFailures, failureCount, recordFailure } from "@/lib/lockout";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken, safeEqual } from "@/lib/session";

export type LoginState =
  | { error: { title: string; body: string }; passwordError?: string; email?: string; locked?: boolean }
  | undefined;

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const { ADMIN_PASSWORD, SESSION_SECRET } = env();
  if (!ADMIN_PASSWORD || !SESSION_SECRET) {
    return { error: { title: "Sign-in isn't set up.", body: "Password login isn't configured on the server. Ask an admin." } };
  }

  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const emails = allowedEmails();
  const emailMode = emails.length > 0;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if ((await failureCount(ip)) >= MAX_ATTEMPTS) {
    console.warn(`[AUTH] login blocked | reason=locked | ip=${ip}`);
    return {
      email,
      locked: true,
      error: { title: "Too many attempts.", body: `Sign-in is locked for ${LOCK_MINUTES} minutes. Try again later.` },
    };
  }

  await new Promise((r) => setTimeout(r, 500)); // slows guessing even when the lockout store is unavailable

  const passwordOk = await safeEqual(password, ADMIN_PASSWORD, SESSION_SECRET);
  const emailOk = !emailMode || emails.includes(email);

  if (!passwordOk || !emailOk) {
    const n = await recordFailure(ip);
    const left = MAX_ATTEMPTS - n;
    console.warn(`[AUTH] login failed | email=${email || "-"} | ip=${ip} | failures=${n}`);
    const locked = n > 0 && left <= 0;
    const warn = n > 0 && left > 0 && left <= 2 ? ` ${left} attempt${left === 1 ? "" : "s"} left before a ${LOCK_MINUTES} min lock.` : "";
    return {
      email,
      locked,
      passwordError: !locked ? "Password didn't match" : undefined,
      error: locked
        ? { title: "Too many attempts.", body: `Sign-in is locked for ${LOCK_MINUTES} minutes. Try again later.` }
        : { title: emailMode ? "Incorrect email or password." : "Incorrect password.", body: `Check your details and try again.${warn}` },
    };
  }

  await clearFailures(ip);
  console.log(`[AUTH] login ok | email=${emailMode ? email : "admin"} | ip=${ip}`);
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(SESSION_SECRET, emailMode ? email : "Admin"), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  redirect("/");
}

export async function logoutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
