export async function validateClientToken(
  backendUrl: string,
  authHeader: string | undefined,
): Promise<boolean> {
  if (!authHeader) {
    console.log("[AUTH] Token validation skipped | reason=no_auth_header");
    return false;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    console.log(`[AUTH] Validating client token | backendUrl=${backendUrl}`);
    const res = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: authHeader,
      },
      signal: controller.signal,
    });
    console.log(
      `[AUTH] Token validation response | status=${res.status} | valid=${res.status === 200}`,
    );
    return res.status === 200;
  } catch (err) {
    console.error(
      `[AUTH] Token validation failed | backendUrl=${backendUrl} | error=${(err as Error).message}`,
    );
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
