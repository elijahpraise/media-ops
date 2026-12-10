import "server-only";
import { env } from "@/lib/kv";

export function allowedEmails(): string[] {
  return (env().ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** What the login screen should offer, derived from server configuration. */
export function loginConfig() {
  const { CF_ACCESS_TEAM_DOMAIN: team, CF_ACCESS_AUD: aud, ADMIN_PASSWORD, SESSION_SECRET } = env();
  return {
    passwordEnabled: Boolean(ADMIN_PASSWORD && SESSION_SECRET),
    emailMode: allowedEmails().length > 0,
    accessEnabled: Boolean(team && aud),
  };
}
