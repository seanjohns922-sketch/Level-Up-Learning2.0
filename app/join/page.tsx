import { redirect } from "next/navigation";

type JoinSearchParams = Promise<{ code?: string | string[] }>;

/** Old class links and QR codes. Students are added by their teacher, so these open
 * the student login with the class code filled in. */
export default async function JoinPage({ searchParams }: { searchParams: JoinSearchParams }) {
  const { code } = await searchParams;
  redirect(typeof code === "string" ? `/login?code=${encodeURIComponent(code)}` : "/login");
}
