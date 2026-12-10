import "server-only";
import { cookies } from "next/headers";
import type { User } from "@/lib/access";
import { workerHost } from "@/lib/kv";

export const SIDEBAR_COOKIE = "media_ops_sidebar";

/** Props for AppShell. The collapsed state comes from a cookie so the first paint is already right. */
export async function shellProps(user: User) {
  return {
    email: user.email,
    method: user.method,
    expiresAt: user.expiresAt,
    workerHost: workerHost(),
    defaultCollapsed: (await cookies()).get(SIDEBAR_COOKIE)?.value === "1",
  };
}
