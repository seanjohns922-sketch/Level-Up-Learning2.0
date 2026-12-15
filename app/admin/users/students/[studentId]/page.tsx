import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminBackLink, AdminCard, AdminNotice, AdminPageHeading, Chip, type ChipTone, Metric, StatusChip } from "@/components/admin/AdminPrimitives";
import { ColumnChart } from "@/components/admin/AdminCharts";
import { SERIES_COLOURS } from "@/components/admin/chart-colours";
import StudentControls from "@/components/admin/StudentControls";
import { formatDateTime, formatDay, humanise, realmPosition, titleCase } from "@/components/admin/admin-format";
import { DEVICE_LABEL, addDays, formatMinutes, learningMinutes } from "@/lib/admin/home-insights";
import { type PlatformStudentTimelineItem, loadPlatformStudentDetail, loadPlatformStudentInsights } from "@/lib/platform-admin-server";
import { getRealmDefinition, tryCanonicalRealmId } from "@/lib/realms/realm-registry";

const NO_ACTIVITY = "No activity";
const DAY_LABEL = new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", day: "numeric" });

const TIMELINE: Record<PlatformStudentTimelineItem["kind"], { label: string; tone: ChipTone }> = {
  lesson: { label: "Lesson", tone: "good" },
  quiz: { label: "Quiz", tone: "good" },
  test: { label: "Test", tone: "dark" },
  sign_in: { label: "Sign-in", tone: "neutral" },
  session: { label: "Session", tone: "neutral" },
  admin: { label: "Admin", tone: "warn" },
  account: { label: "Account", tone: "neutral" },
};

/** One line of plain English for a timeline item. */
function describe(item: PlatformStudentTimelineItem) {
  const detail = item.detail;
  const where = typeof detail.realmId === "string"
    ? realmPosition({ realmId: detail.realmId, workingLevel: typeof detail.level === "string" ? detail.level : null, currentWeek: typeof detail.week === "number" ? detail.week : null })
    : "";
  const score = typeof detail.accuracy === "number" ? ` · ${detail.accuracy}%` : "";
  switch (item.kind) {
    case "lesson":
      return `${where} lesson ${detail.lesson}${score}${typeof detail.minutes === "number" ? ` · ${formatMinutes(detail.minutes)}` : ""}`;
    case "quiz":
      return `Weekly quiz, ${where}${score}${detail.passed ? " · passed" : " · not passed"}`;
    case "test":
      return `${humanise(String(detail.type ?? "test"))}, ${where}${score}`;
    case "sign_in":
      return detail.revoked ? "Signed in (since signed out)" : "Signed in";
    case "session":
      return `${formatMinutes(Number(detail.minutes ?? 0))} in RELIQ on ${DEVICE_LABEL[String(detail.device)] ?? "an unknown device"} · ${formatMinutes(Number(detail.learningMinutes ?? 0))} learning, ${formatMinutes(Number(detail.playMinutes ?? 0))} play`;
    case "admin":
      return `${titleCase(String(detail.action ?? "change"))}${detail.reason ? ` · ${detail.reason}` : ""}`;
    default:
      return titleCase(String(detail.action ?? "account change"));
  }
}

export default async function StudentDetail({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  let data;
  try { data = await loadPlatformStudentDetail(studentId); } catch { notFound(); }
  if (!data) redirect("/login");
  const s = data.detail;
  const insights = await loadPlatformStudentInsights(studentId);
  const primaryClass = s.classes.find((item) => item.primary);

  const byDay = new Map((insights?.days ?? []).map((day) => [day.d, day]));
  const dailyColumns = insights
    ? Array.from({ length: 28 }, (_, index) => {
      const date = addDays(insights.fromDate, index);
      const day = byDay.get(date);
      return { key: date, label: DAY_LABEL.format(new Date(`${date}T00:00:00Z`)), values: [day ? learningMinutes(day) : 0, day?.pl ?? 0] };
    })
    : [];
  const sum = (pick: (day: NonNullable<typeof insights>["days"][number]) => number) => (insights?.days ?? []).reduce((total, day) => total + pick(day), 0);
  const appMinutes = sum((day) => day.lu + day.pl + day.ot);
  const sessions = sum((day) => day.s);

  return (
    <>
      <AdminBackLink href="/admin/users" label="Users" />
      <AdminPageHeading
        eyebrow="Student"
        title={s.name}
        detail={`${s.username ?? "No username"} · ${s.explorerCode ?? "No Explorer Code"} · Joined ${formatDay(s.createdAt)} · ID ${s.id}`}
        action={<><Chip tone="dark">{humanise(s.segment)}</Chip>{insights?.controls.archived ? <Chip tone="alert">Archived</Chip> : null}</>}
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="School" value={s.school?.name ?? "Home learner"} />
        <Metric label="Primary class" value={primaryClass?.name ?? "None"} />
        <Metric label="Year" value={s.yearLevel ?? "Not set"} />
        <Metric label="Last finished work" value={formatDay(s.activity.lastActive, NO_ACTIVITY)} />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          {insights ? (
            <AdminCard title="Last 28 days" detail="Learning is focused time on lesson, quiz and test pages; play is time in the hub, worlds and battles.">
              <ColumnChart
                title="Minutes per day, last 28 days"
                unit="min"
                height={140}
                series={[{ name: "Learning", colour: SERIES_COLOURS.learning }, { name: "Play", colour: SERIES_COLOURS.play }]}
                columns={dailyColumns}
              />
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F1F2EE] pt-4 sm:grid-cols-4">
                {([
                  ["Learning time", formatMinutes(sum(learningMinutes))],
                  ["Days active", insights.days.length],
                  ["Sessions", sessions ? `${sessions} · avg ${formatMinutes(appMinutes / sessions)}` : "—"],
                  ["Lessons · quizzes", `${sum((day) => day.l)} · ${sum((day) => day.q)}`],
                ] as const).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-[#858585]">{label}</dt>
                    <dd className="mt-1 font-display text-lg font-black tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </AdminCard>
          ) : (
            <AdminNotice tone="warn" title="Usage and controls are not available yet.">They need the database update 20261216120000_admin_home_insights_and_controls.sql.</AdminNotice>
          )}

          <AdminCard title="Realms" detail="Current level and week in each realm. Another realm is never used as a substitute.">
            <div className="grid gap-3 md:grid-cols-2">
              {s.realms.map((r) => (
                <div key={`${r.realmId}-${r.programKey}`} className="rounded-xl border border-[#E3E5E0] p-4">
                  <div className="flex justify-between gap-3">
                    <p className="font-bold">{tryCanonicalRealmId(r.realmId) ? getRealmDefinition(r.realmId).name : r.realmId}</p>
                    <Chip>{humanise(r.pathway.toLowerCase())}</Chip>
                  </div>
                  <p className="mt-2 text-sm">{r.workingLevel ?? "Not placed"} · {r.currentWeek ? `Week ${r.currentWeek}` : "No active week"}</p>
                  <p className="mt-1 text-xs text-[#5A5E63]">{r.placementComplete ? "Placement complete" : "Placement not complete"} · Last work {formatDay(r.lastActivity, NO_ACTIVITY)}</p>
                </div>
              ))}
              {s.realms.length === 0 ? <div className="rounded-xl border border-dashed border-[#C9CCC6] p-5 text-sm text-[#5A5E63]">Not placed in any realm.</div> : null}
            </div>
          </AdminCard>

        </div>

        <div className="space-y-5">
          {insights ? <StudentControls studentId={s.id} initial={insights.controls} /> : null}

          <AdminCard title="Access and classes" detail={`Current segment: ${humanise(s.segment)}`}>
            <ul className="divide-y divide-[#F1F2EE]">
              {s.entitlements.map((item, index) => (
                <li key={`${item.source}-${index}`} className="py-3 text-sm first:pt-0">
                  <p className="flex flex-wrap items-center gap-2 font-bold capitalize">{item.source} access <StatusChip status={item.status} /></p>
                  <p className="mt-0.5 text-[#5A5E63]">Billing: {item.billingStatus} · Starts {formatDay(item.startsAt)}{item.endsAt ? ` · Ends ${formatDay(item.endsAt)}` : ""}</p>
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

          <AdminCard title="Linked parents">
            <ul className="divide-y divide-[#F1F2EE]">
              {s.parents.map((parent) => (
                <li key={parent.id}>
                  <Link href={`/admin/users/adults/${parent.id}`} className="flex justify-between gap-3 py-3 text-sm hover:underline">
                    <span className="min-w-0"><b>{parent.name ?? parent.email ?? "Parent"}</b><span className="block truncate text-xs text-[#5A5E63]">{parent.email ?? "No email"}</span></span>
                    <span className="capitalize text-[#5A5E63]">{parent.relationship}</span>
                  </Link>
                </li>
              ))}
              {s.parents.length === 0 ? <li className="text-sm text-[#5A5E63]">No active parent link.</li> : null}
            </ul>
          </AdminCard>
        </div>
      </div>

      <div className="mt-5">
        <AdminCard title="Activity timeline" detail="Newest first: work, sign-ins, sessions, account changes and admin actions.">
          {insights?.timeline.length ? (
            <ol className="divide-y divide-[#F1F2EE]">
              {insights.timeline.map((item, index) => (
                <li key={`${item.at}-${index}`} className="grid grid-cols-[132px_80px_1fr] items-start gap-3 py-2.5 text-sm max-sm:grid-cols-[1fr] max-sm:gap-1">
                  <span className="text-xs tabular-nums text-[#858585]">{formatDateTime(item.at)}</span>
                  <span><Chip tone={TIMELINE[item.kind].tone}>{TIMELINE[item.kind].label}</Chip></span>
                  <span className="min-w-0 text-[#121314]">{describe(item)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-[#5A5E63]">Nothing recorded yet.</p>}
        </AdminCard>
      </div>
    </>
  );
}
