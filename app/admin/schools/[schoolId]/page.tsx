import { Archive } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AdminBackLink,
  AdminCard,
  AdminPageHeading,
  Chip,
  Meter,
  Metric,
  StatusChip,
} from "@/components/admin/AdminPrimitives";
import { formatDateTime, humanise } from "@/components/admin/admin-format";
import SchoolLicenceEditor from "@/components/admin/SchoolLicenceEditor";
import SchoolLicencesPanel from "@/components/admin/SchoolLicencesPanel";
import SchoolLifecycleManager from "@/components/admin/SchoolLifecycleManager";
import SchoolMoveClassHome from "@/components/admin/SchoolMoveClassHome";
import { loadPlatformSchoolClasses, loadPlatformSchoolDetail, loadPlatformSchoolLicences } from "@/lib/platform-admin-server";
import { getSchoolLogo } from "@/lib/school-logos";

const NO_ACTIVITY = "No recorded activity";

export default async function PlatformSchoolDetailPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  const [data, licences, classes] = await Promise.all([
    loadPlatformSchoolDetail(schoolId).catch(() => null),
    loadPlatformSchoolLicences(schoolId),
    loadPlatformSchoolClasses(schoolId),
  ]);
  if (!data) notFound();
  const { detail } = data;
  const archived = detail.school.status === "archived";
  const schoolLogo = getSchoolLogo({ name: detail.school.name, code: detail.school.code });
  const activeTodayStudents = detail.activity.activeTodayStudents ?? [];
  const activity: Array<[string, number | string]> = [
    ["Used platform today", detail.activity.activeToday],
    ["Submitted work today", detail.activity.submittedWorkToday ?? "—"],
    ["Active last 7 days", detail.activity.activeLast7Days ?? detail.activity.activeThisWeek],
    ["Lessons last 7 days", detail.activity.lessonsLast7Days ?? detail.activity.lessonsThisWeek],
    ["Quizzes last 7 days", detail.activity.quizzesLast7Days ?? detail.activity.quizzesThisWeek],
    ["Assessments last 7 days", detail.activity.assessmentsLast7Days ?? detail.activity.assessmentsThisWeek],
  ];
  const homeMix: Array<[string, number]> = [
    ["School only", detail.home.schoolOnly],
    ["Parent linked / no home", detail.home.parentLinkedNoHome],
    ["School + Home", detail.home.schoolAndHome],
    ["Free home access", detail.home.freeHomeAccess],
  ];
  const homeMax = Math.max(1, ...homeMix.map(([, value]) => value));

  return (
    <>
      <AdminBackLink href="/admin/schools" label="Schools & licences" />
      <AdminPageHeading
        eyebrow={`${detail.school.code} · ${detail.licence.academicYear}`}
        title={detail.school.name}
        detail={`${detail.school.state ?? "State not set"} · ${detail.school.sector ?? "Sector not set"} · ${detail.licence.billingStatus === "free" ? "Free 2026 rollout access" : humanise(detail.licence.billingStatus)}`}
        action={<StatusChip status={detail.school.status} />}
        media={schoolLogo ? (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#E3E5E0] bg-white p-2">
            <Image src={schoolLogo.src} alt={schoolLogo.alt} width={72} height={72} priority className="max-h-16 w-auto object-contain" />
          </div>
        ) : null}
      />

      {archived ? (
        <section className="mb-6 flex items-start gap-3 rounded-2xl bg-[#121314] p-5 text-white">
          <Archive className="mt-0.5 h-5 w-5 text-[#83E300]" aria-hidden="true" />
          <div>
            <p className="font-display text-sm font-black uppercase tracking-[0.12em]">Archived school</p>
            <p className="mt-1 text-sm text-white/70">Archived {detail.school.archivedAt ? formatDateTime(detail.school.archivedAt) : "date not recorded"}. {detail.school.archiveReason ?? "No archival reason was recorded."} This view is historical and read-only until restored.</p>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label={archived ? "Historical students" : "Students"} value={archived ? detail.people.historicalStudents : detail.people.students} />
        <Metric label={archived ? "Historical educators" : "Educators"} value={archived ? detail.people.historicalEducators : detail.people.educators} />
        <Metric label="School admins" value={detail.people.schoolAdmins} tone={detail.people.schoolAdmins === 0 && !archived ? "warning" : undefined} detail={detail.people.schoolAdmins === 0 && !archived ? "Invite one below" : undefined} />
        <Metric label="Linked parents" value={detail.people.parentsLinked} />
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <AdminCard title="School licence" detail={`${detail.licence.academicYear} seats and dates`} action={!archived ? <SchoolLicenceEditor detail={detail} /> : null}>
          <div className="grid grid-cols-3 gap-3">
            {([["Seat limit", detail.licence.seatLimit], ["Used", detail.licence.used], ["Available", detail.licence.available]] as const).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F4F5F1] p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#858585]">{label}</p>
                <p className="mt-1 font-display text-3xl font-black tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-sm font-bold"><span>Utilisation</span><span className="tabular-nums">{detail.licence.utilisationPercent}%</span></div>
            <Meter percent={detail.licence.utilisationPercent} warnAt={90} />
          </div>
          <dl className="mt-5 grid gap-4 border-t border-[#F1F2EE] pt-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs font-bold text-[#5A5E63]">Status</dt><dd className="mt-1"><StatusChip status={detail.licence.status} /></dd></div>
            <div><dt className="text-xs font-bold text-[#5A5E63]">Starts</dt><dd className="mt-1 font-bold">{detail.licence.startDate}</dd></div>
            <div><dt className="text-xs font-bold text-[#5A5E63]">Ends</dt><dd className="mt-1 font-bold">{detail.licence.endDate}</dd></div>
          </dl>
        </AdminCard>

        <AdminCard title="School → Home" detail="Where this school's students are on the way to home access.">
          <ul className="space-y-3">
            {homeMix.map(([label, value]) => (
              <li key={label}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-bold">{label}</span><span className="font-display font-black tabular-nums">{value}</span></div>
                <Meter percent={(value / homeMax) * 100} />
              </li>
            ))}
          </ul>
        </AdminCard>
      </section>

      <div className="mt-5"><SchoolLicencesPanel schoolId={detail.school.id} schoolName={detail.school.name} archived={archived} licences={licences} /></div>

      <div className="mt-5">
        <AdminCard title="Activity" detail="Platform use includes student sessions and submitted work. Work totals include completed lessons, quizzes and assessments.">
          <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {activity.map(([label, value]) => (
              <div key={label} className="rounded-xl border-l-4 border-[#83E300] bg-[#F4F5F1] p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#5A5E63]">{label}</p>
                <p className="mt-1 font-display text-2xl font-black tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-[#5A5E63]">Last active: <span className="font-bold text-[#121314]">{formatDateTime(detail.activity.lastActive, NO_ACTIVITY)}</span></p>
          {activeTodayStudents.length ? (
            <div className="mt-5 overflow-hidden rounded-xl border border-[#E3E5E0]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E5E0] bg-[#FAFBF8] px-4 py-3">
                <h3 className="font-display text-sm font-black uppercase tracking-[0.04em]">Students active today</h3>
                <p className="text-xs text-[#5A5E63]">{detail.activity.sessionOnlyToday ?? 0} opened the platform without submitting work</p>
              </div>
              <ul className="divide-y divide-[#F1F2EE]">
                {activeTodayStudents.map((student) => (
                  <li key={student.studentId} className="grid gap-3 px-4 py-3 text-sm sm:grid-cols-[minmax(180px,1fr)_minmax(220px,1fr)_auto] sm:items-center">
                    <Link href={`/admin/users/students/${student.studentId}`} className="font-bold text-[#3D6600] hover:underline">{student.studentName}</Link>
                    <div className="flex flex-wrap gap-1.5">
                      {student.activityTypes.map((type) => <Chip key={type}>{type === "session" ? "Opened platform" : type}</Chip>)}
                    </div>
                    <time className="text-xs text-[#5A5E63] sm:text-right">{formatDateTime(student.lastActive, NO_ACTIVITY)}</time>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </AdminCard>
      </div>

      <div className="mt-5"><SchoolLifecycleManager detail={detail} /></div>

      {!archived ? <div className="mt-5"><SchoolMoveClassHome schoolName={detail.school.name} classes={classes} /></div> : null}

      <div className="mt-5">
        <AdminCard title="Lifecycle history" bodyClassName="">
          <ul className="divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
            {detail.audit.map((entry) => (
              <li key={entry.id} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[1fr_auto]">
                <div><p className="font-bold">{humanise(entry.action)}</p>{entry.reason ? <p className="mt-0.5 text-[#5A5E63]">{entry.reason}</p> : null}</div>
                <time className="text-xs text-[#5A5E63]">{formatDateTime(entry.createdAt)}</time>
              </li>
            ))}
          </ul>
          {!detail.audit.length ? <p className="px-5 py-6 text-sm text-[#5A5E63]">No Platform Admin lifecycle changes recorded.</p> : null}
        </AdminCard>
      </div>
    </>
  );
}
