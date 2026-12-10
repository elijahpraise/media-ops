// Secrets aren't in wrangler.jsonc, so they're not in the generated worker-configuration.d.ts.
interface CloudflareEnv {
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  /** Optional comma-separated allow-list. When set, login requires one of these emails. */
  ADMIN_EMAILS?: string;
}
