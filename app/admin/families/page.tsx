import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ADMIN_TD,
  AdminCard,
  AdminCardLink,
  AdminFilterLinks,
  AdminNotice,
  AdminPageHeading,
  AdminTable,
  AdminTableHeader,
  Chip,
  type ChipTone,
  FutureMetric,
  KpiBand,
  Meter,
} from "@/components/admin/AdminPrimitives";
import { formatDay, humanise } from "@/components/admin/admin-format";
import { countByBillingStatus, groupHomeFamilies, type HomeFamily, type HomeStudent } from "@/components/admin/home-families";
import { loadPlatformHomeUsers } from "@/lib/platform-admin-server";

/**
 * Families & billing: home households, their children and each child's home
 * access. Reads the existing home-users snapshot only. Payment figures
 * (subscriptions, trials, failed payments, income) have reserved places that
 * stay empty until a payment provider is connected and its data is readable.
 */

type View = "all" | "home_only" | "school_and_home";
const VIEWS: ReadonlyArray<readonly [View, string]> = [["all", "All families"], ["home_only", "Home only"], ["school_and_home", "Also at school"]];

const BILLING_ORDER = ["paid", "trial", "free", "complimentary", "expired", "unknown"];
const BILLING_LABEL: Record<string, string> = {
  paid: "Paid",
  trial: "Trial",
  free: "Free",
  complimentary: "Complimentary",
  expired: "Expired",
  unknown: "Not recorded",
};
const BILLING_TONE: Record<string, ChipTone> = { paid: "good", trial: "dark", expired: "warn" };

function BillingChip({ status }: { status: string | null }) {
  const key = status ?? "unknown";
  return <Chip tone={BILLING_TONE[key] ?? "neutral"}>{BILLING_LABEL[key] ?? humanise(key)}</Chip>;
}

function ChildLine({ child }: { child: HomeStudent }) {
  return (
    <li className="flex min-h-6 flex-wrap items-center gap-x-2">
      <Link href={`/admin/users/students/${child.studentId}`} className="font-bold hover:underline">{child.studentName}</Link>
      <span className="text-xs text-[#5A5E63]">
        {child.yearLevel ?? "Year not set"} · {child.segment === "home_only" ? "Home only" : child.schoolName ?? "Also at school"}
      </span>
    </li>
  );
}

function matchesView(family: HomeFamily, view: View) {
  return view === "all" || family.children.some((child) => child.segment === view);
}

export default async function PlatformFamiliesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const requested = (await searchParams).view;
  const view: View = VIEWS.some(([value]) => value === requested) ? (requested as View) : "all";

  const result = await loadPlatformHomeUsers()
    .then((data) => ({ data, loadFailed: false }))
    .catch((error) => {
      console.error("[PlatformFamiliesPage] home snapshot failed", error);
      return { data: null, loadFailed: true };
    });
  if (!result.loadFailed && !result.data) redirect("/login");

  const heading = (
    <AdminPageHeading
      eyebrow="Business"
      title="Families & billing"
      detail="Home families, their children and each child's home access. Payment details will join this page when home subscriptions are switched on."
    />
  );

  if (!result.data) {
    return (
      <>
        {heading}
        <AdminNotice tone="warn" title="Family data is temporarily unavailable.">
          The home data view could not load. Other Platform Admin sections are unaffected, so try again shortly.
        </AdminNotice>
      </>
    );
  }

  const { students, totals, generatedAt } = result.data.snapshot;
  const { families, unlinked } = groupHomeFamilies(students);
  const parentAccounts = families.reduce((sum, family) => sum + family.parents.length, 0);
  const billing = countByBillingStatus(students);
  const billingRows = BILLING_ORDER.filter((status) => billing.has(status)).concat([...billing.keys()].filter((status) => !BILLING_ORDER.includes(status)));
  const markedPaidOrTrial = (billing.get("paid") ?? 0) + (billing.get("trial") ?? 0);
  const shown = families.filter((family) => matchesView(family, view));
  const shownUnlinked = unlinked.filter((child) => view === "all" || child.segment === view);

  return (
    <>
      {heading}

      <KpiBand
        label="Home families at a glance"
        items={[
          { label: "Families", value: families.length, detail: `${parentAccounts} parent ${parentAccounts === 1 ? "account" : "accounts"}` },
          { label: "Children with home access", value: totals.homeUsers, detail: `${totals.homeOnly} home only · ${totals.schoolAndHome} also at school` },
          { label: "No parent linked", value: unlinked.length, detail: "Home learners without a family account" },
          { label: "Paid or trial", value: markedPaidOrTrial, detail: markedPaidOrTrial ? "From each child's access record" : "None marked paid or trial yet" },
        ]}
      />

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.35fr]">
        <AdminCard title="Home access by type" detail="Each child's home access, as recorded on their access record.">
          {billingRows.length === 0 ? <p className="text-sm text-[#5A5E63]">No children have home access yet.</p> : null}
          <ul className="space-y-3">
            {billingRows.map((status) => {
              const count = billing.get(status) ?? 0;
              return (
                <li key={status}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <BillingChip status={status === "unknown" ? null : status} />
                    <span className="font-display font-black tabular-nums">{count}</span>
                  </div>
                  <Meter percent={(count / Math.max(1, students.length)) * 100} label={`${count} of ${students.length} children: ${BILLING_LABEL[status] ?? status}`} />
                </li>
              );
            })}
          </ul>
        </AdminCard>

        <AdminCard
          title="Payments"
          detail="Reserved for home subscriptions. These stay empty until a payment provider is connected and its records can be read here."
          action={<Chip>Not connected</Chip>}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FutureMetric label="Monthly income" />
            <FutureMetric label="Active subscriptions" />
            <FutureMetric label="Trials ending soon" />
            <FutureMetric label="Failed payments" />
            <FutureMetric label="Cancellations" />
            <FutureMetric label="Stripe · Apple split" />
          </div>
        </AdminCard>
      </div>

      <div className="mt-5">
        <AdminTable
          columns={["Family", "Children", "Home access", "Home since", "Access ends", "Last active"]}
          minWidthClass="min-w-[1000px]"
          isEmpty={shown.length === 0}
          empty={families.length === 0 ? "No home families yet. Families appear here when a parent links a child with home access." : "No families match this view."}
          header={
            <AdminTableHeader title="Families" detail={`${shown.length} of ${families.length} families · updated ${formatDay(generatedAt)}`}>
              <AdminFilterLinks label="Filter families" options={VIEWS} current={view} href={(value) => (value === "all" ? "/admin/families" : `/admin/families?view=${value}`)} />
            </AdminTableHeader>
          }
        >
          {shown.map((family) => (
            <tr key={family.key} className="align-top">
              <td className={`${ADMIN_TD} align-top`}>
                <ul className="space-y-1.5">
                  {family.parents.map((parent, index) => (
                    <li key={parent.parentUserId ?? index}>
                      {parent.parentUserId ? (
                        <Link href={`/admin/users/adults/${parent.parentUserId}`} className="font-bold hover:underline">{parent.parentName || "Parent"}</Link>
                      ) : (
                        <span className="font-bold">{parent.parentName || "Parent"}</span>
                      )}
                      <span className="block text-xs text-[#5A5E63]">{parent.parentEmail ?? "No email on file"}</span>
                    </li>
                  ))}
                </ul>
              </td>
              <td className={`${ADMIN_TD} align-top`}><ul className="space-y-1.5">{family.children.map((child) => <ChildLine key={child.studentId} child={child} />)}</ul></td>
              <td className={`${ADMIN_TD} align-top`}>
                <ul className="space-y-1.5" aria-label="Home access for each child">
                  {family.children.map((child) => <li key={child.studentId} className="flex min-h-6 items-center"><BillingChip status={child.billingStatus} /></li>)}
                </ul>
              </td>
              <td className={`${ADMIN_TD} align-top text-[#5A5E63]`}>{formatDay(family.homeSince)}</td>
              <td className={`${ADMIN_TD} align-top text-[#5A5E63]`}>{family.accessEnds ? formatDay(family.accessEnds) : "No end date"}</td>
              <td className={`${ADMIN_TD} align-top text-[#5A5E63]`}>{formatDay(family.lastActiveAt, "No activity")}</td>
            </tr>
          ))}
        </AdminTable>
      </div>

      <div className="mt-5">
        <AdminTable
          columns={["Child", "Home access", "Home since", "Last active"]}
          minWidthClass="min-w-[720px]"
          isEmpty={shownUnlinked.length === 0}
          empty="Every home learner in this view has a parent linked."
          header={<AdminTableHeader title="No parent linked" detail="Children with home access and no linked parent account." />}
        >
          {shownUnlinked.map((child) => (
            <tr key={child.studentId}>
              <td className={ADMIN_TD}><ul><ChildLine child={child} /></ul></td>
              <td className={ADMIN_TD}><BillingChip status={child.billingStatus} /></td>
              <td className={`${ADMIN_TD} text-[#5A5E63]`}>{formatDay(child.homeStartedAt)}</td>
              <td className={`${ADMIN_TD} text-[#5A5E63]`}>{formatDay(child.lastActiveAt, "No activity")}</td>
            </tr>
          ))}
        </AdminTable>
      </div>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#E3E5E0] bg-white px-5 py-4 text-sm text-[#5A5E63] md:flex-row md:items-center md:justify-between">
        <p>Parent emails are personal data: keep them internal and respect consent and unsubscribe requests.</p>
        <AdminCardLink href="/admin/home/users">Home contact list</AdminCardLink>
      </div>
    </>
  );
}
