import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminBackLink, AdminCard, AdminPageHeading, Chip, Metric, StatusChip } from "@/components/admin/AdminPrimitives";
import { formatDay, humanise } from "@/components/admin/admin-format";
import { loadPlatformStudentDetail } from "@/lib/platform-admin-server";
import { getRealmDefinition, tryCanonicalRealmId } from "@/lib/realms/realm-registry";

const NO_ACTIVITY = "No activity";

export default async function StudentDetail({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  let data;
  try { data = await loadPlatformStudentDetail(studentId); } catch { notFound(); }
  if (!data) redirect("/login");
  const s = data.detail;
  const primaryClass = s.classes.find((item) => item.primary);

  return (
    <>
      <AdminBackLink href="/admin/users" label="Users" />
      <AdminPageHeading
        eyebrow="Student · read only"
        title={s.name}
        detail={`${s.username ?? "No username"} · ${s.explorerCode ?? "No Explorer Code"} · ID ${s.id}`}
        action={<Chip tone="dark">{humanise(s.segment)}</Chip>}
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="School" value={s.school?.name ?? "Not assigned"} />
        <Metric label="Primary class" value={primaryClass?.name ?? "Not assigned"} />
        <Metric label="Year" value={s.yearLevel ?? "Not set"} />
        <Metric label="Last activity" value={formatDay(s.activity.lastActive, NO_ACTIVITY)} />
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-2">
        <AdminCard title="Access and classes" detail={`Current segment: ${humanise(s.segment)}`}>
          <ul className="divide-y divide-[#F1F2EE]">
            {s.entitlements.map((item, index) => (
              <li key={`${item.source}-${index}`} className="py-3 text-sm first:pt-0">
                <p className="flex flex-wrap items-center gap-2 font-bold capitalize">{item.source} access <StatusChip status={item.status} /></p>
                <p className="mt-0.5 text-[#5A5E63]">Billing: {item.billingStatus} · Starts {formatDay(item.startsAt, NO_ACTIVITY)}{item.endsAt ? ` · Ends ${formatDay(item.endsAt)}` : ""}</p>
              </li>
            ))}
            {s.entitlements.length === 0 ? <li className="text-sm text-[#5A5E63]">No entitlement.</li> : null}
          </ul>
          {s.classes.length ? (
            <div className="mt-3 space-y-1 border-t border-[#F1F2EE] pt-3 text-sm">
              {s.classes.map((item) => <p key={item.id}><b>{item.name}</b>{item.primary ? " · Primary homeroom" : ""}{item.academicYear ? ` · ${item.academicYear}` : ""}</p>)}
            </div>
          ) : null}
        </AdminCard>
        <AdminCard title="Canonical activity">
          <dl className="grid grid-cols-3 gap-3">
            {([["Lessons · 7d", s.activity.lessons7d], ["Quizzes · 7d", s.activity.quizzes7d], ["Assessments · 30d", s.activity.assessments30d]] as const).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F4F5F1] p-4">
                <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-[#5A5E63]">{label}</dt>
                <dd className="mt-1 font-display text-3xl font-black tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </AdminCard>
      </section>

      <div className="mt-5">
        <AdminCard title="Realm learning snapshots" detail="Only canonical realm-scoped rows are shown. Missing placement is shown as Not placed; another realm is never used as a substitute.">
          <div className="grid gap-3 md:grid-cols-2">
            {s.realms.map((r) => (
              <div key={`${r.realmId}-${r.programKey}`} className="rounded-xl border border-[#E3E5E0] p-4">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-bold">{tryCanonicalRealmId(r.realmId) ? getRealmDefinition(r.realmId).name : r.realmId}</p>
                    <p className="font-mono text-[11px] text-[#858585]">{r.programKey}</p>
                  </div>
                  <Chip>{r.pathway}</Chip>
                </div>
                <p className="mt-2 text-sm">{r.workingLevel ?? "Not placed"} · {r.currentWeek ? `Week ${r.currentWeek}` : "No active week"}</p>
                <p className="mt-1 text-xs text-[#5A5E63]">{r.placementComplete ? "Placement complete" : "Placement not complete"} · Last activity {formatDay(r.lastActivity, NO_ACTIVITY)}</p>
              </div>
            ))}
            {s.realms.length === 0 ? <div className="rounded-xl border border-dashed border-[#C9CCC6] p-5 text-sm text-[#5A5E63]">Not placed in any realm.</div> : null}
          </div>
        </AdminCard>
      </div>

      <div className="mt-5">
        <AdminCard title="Linked parents">
          <ul className="divide-y divide-[#F1F2EE]">
            {s.parents.map((parent) => (
              <li key={parent.id}>
                <Link href={`/admin/users/adults/${parent.id}`} className="flex justify-between gap-3 py-3 text-sm hover:underline">
                  <span className="font-bold">{parent.name ?? parent.email ?? "Parent"}</span>
                  <span className="capitalize text-[#5A5E63]">{parent.relationship}</span>
                </Link>
              </li>
            ))}
            {s.parents.length === 0 ? <li className="text-sm text-[#5A5E63]">No active parent link.</li> : null}
          </ul>
        </AdminCard>
      </div>
    </>
  );
}
