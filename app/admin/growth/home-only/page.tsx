import { redirect } from "next/navigation";
import { AdminBackLink, AdminPageHeading, Metric } from "@/components/admin/AdminPrimitives";
import { loadPlatformHomeOnly } from "@/lib/platform-admin-server";

export default async function PlatformHomeOnlyPage() {
  const data = await loadPlatformHomeOnly();
  if (!data) redirect("/login");
  const snapshot = data.snapshot;
  return <>
    <AdminBackLink href="/admin/growth" label="School to home growth" />
    <AdminPageHeading eyebrow="Insights" title="Home only" detail="Students with active Home access and no active School entitlement. They are intentionally excluded from school-to-home conversion rates." />
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Home Only students" value={snapshot.students} />
      <Metric label="Active · 7 days" value={snapshot.active7d} />
      <Metric label="Linked parents" value={snapshot.parents} />
      <Metric label="Average activity · 7d" value={snapshot.averageActivity7d} detail={`${snapshot.events7d} canonical events`} />
    </section>
  </>;
}
