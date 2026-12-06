import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminCard, AdminCardLink, AdminNotice, AdminPageHeading, Meter, Metric, adminButton } from "@/components/admin/AdminPrimitives";
import { loadPlatformHomeUsers } from "@/lib/platform-admin-server";

const HEADING = {
  eyebrow: "People",
  title: "Home access",
  detail: "2026 home access is free. Parent linking, home entitlement and billing classification remain separate.",
  action: <Link href="/admin/home/users" className={adminButton("secondary")}>View home users</Link>,
};

export default async function PlatformHomeAdminPage() {
  const result = await loadPlatformHomeUsers().then((data) => ({ data, loadFailed: false })).catch((error) => {
    console.error("[PlatformHomeAdminPage] home snapshot failed", error);
    return { data: null, loadFailed: true };
  });
  const { data, loadFailed } = result;
  if (loadFailed) {
    return (
      <>
        <AdminPageHeading {...HEADING} />
        <AdminNotice tone="warn" title="Home metrics are temporarily unavailable.">The Home data view could not load. Other Platform Admin sections are unaffected.</AdminNotice>
      </>
    );
  }
  if (!data) redirect("/login");

  const { totals } = data.snapshot;
  const emailCoverage = totals.homeUsers ? ((totals.homeUsers - totals.withoutParentEmail) / totals.homeUsers) * 100 : 0;
  return (
    <>
      <AdminPageHeading {...HEADING} />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Home users" value={totals.homeUsers} detail="Free during 2026" />
        <Metric label="Home only" value={totals.homeOnly} detail={`${totals.schoolAndHome} also learn at school`} />
        <Metric label="Parents linked" value={totals.linkedParents} />
        <Metric label="Parent emails" value={totals.parentEmails} />
      </section>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <AdminCard title="Parent contact coverage" detail="Home users with at least one linked parent email.">
          <div className="mb-2 flex items-baseline justify-between text-sm">
            <span className="font-bold">{totals.homeUsers - totals.withoutParentEmail} of {totals.homeUsers}</span>
            <span className="text-[#5A5E63]">{totals.withoutParentEmail} without an email</span>
          </div>
          <Meter percent={emailCoverage} />
        </AdminCard>
        <AdminCard title="Families & billing" detail="Households, their children, access types and the reserved payment figures." action={<AdminCardLink href="/admin/families">Open</AdminCardLink>}>
          <p className="text-sm text-[#5A5E63]">Paid subscribers, monthly income and churn will appear there once home subscriptions are switched on.</p>
        </AdminCard>
      </div>
    </>
  );
}
