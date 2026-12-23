// Server only: identifies the signed-in parent from their Supabase access token and
// reads their family billing through their own (parent-role checked) RPC.
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase-config";
import { verifyAdultAccessToken, type AuthUser } from "@/lib/school-platform-server";
import { parseParentHomeBilling, type ParentHomeBilling } from "@/lib/billing/parent-billing";
import { BillingError } from "@/lib/billing/billing-error";

export type ParentSession = {
  readonly user: AuthUser;
  readonly accessToken: string;
  readonly billing: ParentHomeBilling;
};

export async function parentRpc<T>(accessToken: string, name: string, args: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    cache: "no-store",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!response.ok) {
    const details = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new BillingError(response.status === 401 || response.status === 403 ? 403 : 400, details?.message ?? "Request failed");
  }
  const body = await response.text();
  return (body ? JSON.parse(body) : null) as T;
}

/** The signed-in adult behind a request's Bearer token. */
export async function requireAdult(request: Request): Promise<{ user: AuthUser; accessToken: string }> {
  const authorization = request.headers.get("authorization") ?? "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : "";
  const user = await verifyAdultAccessToken(accessToken);
  if (!user) throw new BillingError(401, "Please sign in again.");
  return { user, accessToken };
}

export async function requireParent(request: Request): Promise<ParentSession> {
  const { user, accessToken } = await requireAdult(request);
  const billing = parseParentHomeBilling(await parentRpc(accessToken, "get_my_home_billing"));
  return { user, accessToken, billing };
}
