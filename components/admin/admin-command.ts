/**
 * Sends one owner command to /api/admin/command. The route re-checks platform
 * owner access on the server for every call; this helper only shapes errors.
 */
export async function adminCommand<T = Record<string, unknown>>(
  payload: Record<string, unknown>,
  fallbackError: string,
): Promise<T> {
  const response = await fetch("/api/admin/command", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = (await response.json().catch(() => null)) as (T & { error?: unknown }) | null;
  if (!response.ok) {
    throw new Error(typeof result?.error === "string" && result.error ? result.error : fallbackError);
  }
  return (result ?? {}) as T;
}
