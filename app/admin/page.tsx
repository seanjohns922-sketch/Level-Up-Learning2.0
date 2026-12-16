import { ArrowRight, ChevronRight, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ADMIN_KICKER,
  AdminCard,
  AdminCardLink,
  AdminEmpty,
  AdminTable,
  ADMIN_TD,
  Chip,
  KpiBand,
  Meter,
  StatusChip,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { formatShortDay, humanise } from "@/components/admin/admin-format";
import { groupHomeFamilies } from "@/components/admin/home-families";
import { loadPlatformAdminHome } from "@/lib/platform-admin-server";
import { schoolTerm } from "@/lib/proficiency";

/** Platform admin home: how the business is doing, what needs Sean, then the schools. */

const DAY = 86400000;
const LONG_DATE = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", weekday: "long", day: "numeric", month: "long" });
const HOUR = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", hour: "numeric", hourCycle: "h23" });

type Task = { key: string; tag: string; urgent: boolean; school: string; detail: string; action: string; href: string };

function taskFromAttention(item: { schoolId: string; schoolName: string; severity: string; category: string; detail: string }, index: number): Task {
  const category = item.category.toLowerCase();
  const setup = /admin/.test(category);
  const usage = /seat|capacity/.test(category);
  return {
    key: `${item.schoolId}-${item.category}-${index}`,
    tag: setup ? "Setup" : usage ? "Usage" : item.category,
    urgent: item.severity === "critical",
    school: item.schoolName,
    detail: item.detail,
    action: setup ? "Invite admin" : usage ? "Review seats" : "Open school",
    href: `/admin/schools/${item.schoolId}`,
  };
}

function Figure({ value, label }: { value: number | string; label: string }) {
  return (
    <p className="min-w-0">
      <b className="block font-display text-2xl font-black tabular-nums leading-tight text-[#121314]">{value}</b>
      <span className="block text-xs text-[#5A5E63]">{label}</span>
    </p>
  );
}

export default async function PlatformAdminOverviewPage() {
  const data = await loadPlatformAdminHome();
  if (!data) redirect("/login");
  const { access, snapshot, schools, engagement, homeUsers, licences } = data;

  const now = new Date(snapshot.generatedAt);
  const hour = Number(HOUR.format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = (access.context.displayName ?? "").split(" ")[0] || "there";
  const term = schoolTerm(snapshot.generatedAt);
  const nextYear = now.getFullYear() + 1;

  const current = schools.filter((school) => school.status !== "archived");
  const activeSchools = current.filter((school) => school.status === "active").length;
  const trialSchools = current.filter((school) => school.status === "trial").length;
  const studentsWithAccess = snapshot.userMix.schoolOnly + snapshot.userMix.schoolAndHome + snapshot.userMix.homeOnly;
  const notActive30d = Math.max(0, studentsWithAccess - snapshot.activity.active30d);
  const weekChange = snapshot.activity.active7d - snapshot.activity.previous7d;
  const seatPercent = snapshot.scale.schoolSeats > 0 ? Math.round((snapshot.scale.seatsUsed / snapshot.scale.schoolSeats) * 100) : 0;
  const homeTotal = snapshot.userMix.schoolAndHome + snapshot.userMix.homeOnly;
  const conversion = snapshot.growth.schoolStudents === 0 ? 0 : Math.round((snapshot.growth.homeActivated / snapshot.growth.schoolStudents) * 1000) / 10;

  // Next year's licence per school (null when the renewal update isn't applied).
  const renewed = (schoolId: string) => licences?.get(schoolId)?.some((licence) => licence.calendarYear === nextYear) ?? null;
  const renewalTasks: Task[] = licences
    ? current
      .filter((school) => renewed(school.id) === false && school.licenceEndDate && new Date(school.licenceEndDate).getFullYear() <= now.getFullYear())
      .map((school) => ({
        key: `${school.id}-renewal`,
        tag: "Renewal",
        urgent: false,
        school: school.name,
        detail: `${school.status === "trial" ? "Trial" : `${now.getFullYear()} licence`} ends ${formatShortDay(school.licenceEndDate)} · no ${nextYear} licence`,
        action: `Add ${nextYear} licence`,
        href: `/admin/schools/${school.id}`,
      }))
    : [];
  const attentionTasks = snapshot.attention
    .filter((item) => item.severity === "critical" || item.severity === "attention")
    .map(taskFromAttention);
  const tasks = [...attentionTasks.filter((task) => task.urgent), ...renewalTasks, ...attentionTasks.filter((task) => !task.urgent)];
  const signed = licences ? current.filter((school) => renewed(school.id)).length : 0;

  const engagementBySchool = new Map((engagement?.schools ?? []).map((row) => [row.schoolId, row]));
  const schoolRows = [...current].sort((a, b) => (b.lastActive ? Date.parse(b.lastActive) : 0) - (a.lastActive ? Date.parse(a.lastActive) : 0));

  const homeStudents = homeUsers?.students ?? [];
  const households = homeUsers ? groupHomeFamilies(homeStudents) : null;
  const latestHome = [...homeStudents].filter((student) => student.homeStartedAt).sort((a, b) => Date.parse(b.homeStartedAt!) - Date.parse(a.homeStartedAt!)).slice(0, 4);
  const homeActive7d = homeStudents.filter((student) => student.lastActiveAt && now.getTime() - Date.parse(student.lastActiveAt) <= 7 * DAY).length;

  const weekMax = Math.max(1, snapshot.activity.active7d, snapshot.activity.previous7d);
  const recentChanges = snapshot.recentChanges.slice(0, 5);

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className={ADMIN_KICKER}>{LONG_DATE.format(now)}{term ? ` · Term ${term.term}` : ""}</p>
          <h1 className="mt-2 font-display text-3xl font-black uppercase leading-none tracking-tight md:text-[34px]">{greeting}, {firstName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/schools?new=1" className={adminButton("primary")}><Plus className="h-4 w-4" aria-hidden="true" />New school</Link>
          <Link href="/admin/families" className={adminButton("secondary")}><Wallet className="h-4 w-4" aria-hidden="true" />Families &amp; billing</Link>
        </div>
      </div>

      <div className="mt-6">
        <KpiBand
          label="How the business is doing"
          items={[
            { label: "Schools", value: snapshot.scale.schools, detail: `${activeSchools} active · ${trialSchools} trial` },
            { label: "Students with access", value: studentsWithAccess, detail: `${snapshot.scale.seatsUsed} of ${snapshot.scale.schoolSeats} school seats (${seatPercent}%)` },
            {
              label: "Active this week",
              value: snapshot.activity.active7d,
              detail: weekChange === 0 ? "Same as last week" : `${weekChange > 0 ? "▲" : "▼"} ${Math.abs(weekChange)} on last week`,
              positive: weekChange > 0,
            },
            { label: "Home learners", value: homeTotal, detail: `${snapshot.userMix.homeOnly} home only · ${snapshot.userMix.schoolAndHome} with school` },
            households
              ? { label: "Home families", value: households.families.length, detail: `${households.unlinked.length} home ${households.unlinked.length === 1 ? "learner" : "learners"} without a parent linked` }
              : { label: "Home families", value: "—", detail: "Home data didn't load" },
          ]}
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <AdminCard
          title={<>Needs your attention <span className="ml-1 rounded-full bg-[#121314] px-2 py-0.5 align-middle text-[11px] text-[#83E300]">{tasks.length}</span></>}
          detail="Setup, renewals and seat limits, most urgent first."
          bodyClassName=""
        >
          {tasks.length === 0 ? <AdminEmpty>Nothing needs you right now.</AdminEmpty> : null}
          <ul className="divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
            {tasks.slice(0, 7).map((task) => (
              <li key={task.key} className="flex items-center gap-4 px-5 py-3">
                <span className="w-20 shrink-0"><Chip tone={task.urgent ? "alert" : "warn"}>{task.tag}</Chip></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{task.school}</p>
                  <p className="truncate text-xs text-[#5A5E63]">{task.detail}</p>
                </div>
                <Link href={task.href} className={adminButton("secondary", "sm")}>{task.action}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
              </li>
            ))}
          </ul>
          {tasks.length > 7 ? <div className="border-t border-[#F1F2EE] px-5 py-3"><AdminCardLink href="/admin/schools">{tasks.length - 7} more in Schools</AdminCardLink></div> : null}
        </AdminCard>

        <AdminCard title="This week" detail="Students who used RELIQ, against last week." action={<AdminCardLink href="/admin/analytics">Analytics</AdminCardLink>}>
          <div className="grid gap-2.5">
            {([["This week", snapshot.activity.active7d, "bg-[#83E300]"], ["Last week", snapshot.activity.previous7d, "bg-[#C9CCC6]"]] as const).map(([label, value, colour]) => (
              <div key={label} className="grid grid-cols-[76px_1fr_44px] items-center gap-3">
                <span className="text-xs font-bold text-[#5A5E63]">{label}</span>
                <span className="block h-3 overflow-hidden rounded-full bg-[#F1F2EE]"><span className={`block h-full rounded-full ${colour}`} style={{ width: `${(value / weekMax) * 100}%` }} /></span>
                <span className="text-right font-display font-black tabular-nums">{value}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F1F2EE] pt-4">
            <Figure value={snapshot.activity.learners7d ?? "—"} label="finished work" />
            <Figure value={snapshot.activity.lessons7d} label="lessons" />
            <Figure value={snapshot.activity.quizzes7d} label="quizzes" />
            <Figure value={snapshot.activity.assessments30d} label="tests in 30 days" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#F1F2EE] pt-4">
            <Figure value={snapshot.activity.newStudents7d} label="new students" />
            <Figure value={snapshot.activity.newParentLinks7d} label="new parent links" />
            <Figure value={snapshot.activity.newHomeActivations7d} label="new home starts" />
          </div>
          <p className="mt-4 rounded-xl bg-[#F4F5F1] px-3 py-2 text-xs text-[#5A5E63]">
            <b className="text-[#121314]">{notActive30d} of {studentsWithAccess}</b> students haven&apos;t used RELIQ in 30 days.
          </p>
        </AdminCard>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <AdminCard title={`${nextYear} renewals`} action={<AdminCardLink href="/admin/schools">Schools</AdminCardLink>}>
          {licences ? (
            <>
              <Meter percent={current.length ? (signed / current.length) * 100 : 0} label={`${signed} of ${current.length} schools renewed`} />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Figure value={signed} label={`with a ${nextYear} licence`} />
                <Figure value={current.length - signed} label="not yet" />
              </div>
              <ul className="mt-4 divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
                {current.slice(0, 5).map((school) => (
                  <li key={school.id}>
                    <Link href={`/admin/schools/${school.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:underline">
                      <span className="min-w-0 truncate font-bold">{school.name}</span>
                      <Chip tone={renewed(school.id) ? "good" : "neutral"}>{renewed(school.id) ? "Signed" : "Not yet"}</Chip>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-[#5A5E63]">Renewals appear once the licence-renewal database update is applied.</p>
          )}
        </AdminCard>

        <AdminCard title="Home learners" action={<AdminCardLink href="/admin/home">Home users</AdminCardLink>}>
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-bold">School to home</span>
            <span className="text-[#5A5E63]"><b className="text-[#121314]">{conversion}%</b> · {snapshot.growth.homeActivated} of {snapshot.growth.schoolStudents}</span>
          </div>
          <div className="mt-1.5"><Meter percent={Math.max(conversion, conversion > 0 ? 2 : 0)} /></div>
          {homeUsers ? (
            <>
              <div className="mt-3 flex items-baseline justify-between text-xs">
                <span className="font-bold">Active at home this week</span>
                <span className="text-[#5A5E63]"><b className="text-[#121314]">{homeActive7d} of {homeStudents.length}</b></span>
              </div>
              <div className="mt-1.5"><Meter percent={homeStudents.length ? (homeActive7d / homeStudents.length) * 100 : 0} /></div>
              <p className="mt-4 text-[10px] font-black uppercase tracking-[0.16em] text-[#858585]">Latest home starts</p>
              {latestHome.length === 0 ? <p className="mt-2 text-xs text-[#5A5E63]">No home sign-ups yet.</p> : null}
              <ul className="mt-1 divide-y divide-[#F1F2EE]">
                {latestHome.map((student) => (
                  <li key={student.studentId}>
                    <Link href={`/admin/users/students/${student.studentId}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:underline">
                      <span className="min-w-0 truncate"><b>{student.studentName}</b><span className="ml-2 text-xs text-[#5A5E63]">{student.segment === "home_only" ? "Home only" : student.schoolName ?? "With school"}</span></span>
                      <span className="shrink-0 text-xs text-[#858585]">{formatShortDay(student.homeStartedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-sm text-[#5A5E63]">Home learner details didn&apos;t load. The totals above are still current.</p>
          )}
        </AdminCard>

        <AdminCard title="Recent changes" action={<AdminCardLink href="/admin/audit">Audit log</AdminCardLink>}>
          {recentChanges.length === 0 ? <p className="text-sm text-[#5A5E63]">No recent changes recorded.</p> : null}
          <ul className="divide-y divide-[#F1F2EE]">
            {recentChanges.map((change, index) => (
              <li key={`${change.createdAt}-${index}`} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{change.title}</p>
                  <p className="truncate text-xs text-[#5A5E63]">{change.reason ?? humanise(change.source)}</p>
                </div>
                <span className="shrink-0 text-xs text-[#858585]">{formatShortDay(change.createdAt)}</span>
              </li>
            ))}
          </ul>
        </AdminCard>
      </div>

      <div className="mt-5">
        <AdminTable
          columns={["School", "Status", "Seats", "Active this week", "Last active", String(nextYear), ""]}
          minWidthClass="min-w-[780px]"
          isEmpty={schoolRows.length === 0}
          empty="No schools yet."
          header={
            <div className="flex items-center justify-between border-b border-[#E3E5E0] px-5 py-4">
              <h2 className="font-display text-[15px] font-black uppercase tracking-[0.04em]">Schools</h2>
              <AdminCardLink href="/admin/schools">All schools</AdminCardLink>
            </div>
          }
        >
          {schoolRows.map((school) => {
            const percent = school.seatLimit ? (school.used / school.seatLimit) * 100 : 0;
            const isRenewed = renewed(school.id);
            const href = `/admin/schools/${school.id}`;
            const engagementRow = engagementBySchool.get(school.id);
            return (
              <tr key={school.id} className="hover:bg-[#FAFBF8]">
                <td className={ADMIN_TD}><Link href={href} className="font-bold hover:underline">{school.name}</Link></td>
                <td className={ADMIN_TD}><StatusChip status={school.status} /></td>
                <td className={`${ADMIN_TD} w-44`}>
                  <span className="block text-xs font-semibold tabular-nums text-[#3F4246]">{school.used} / {school.seatLimit}</span>
                  <span className="mt-1 block"><Meter percent={percent} warnAt={85} /></span>
                </td>
                <td className={`${ADMIN_TD} tabular-nums`}>
                  <span className="block font-bold">{engagementRow?.active7d ?? "—"}</span>
                  {engagementRow?.learners7d !== undefined && engagementRow.active7d > 0 ? <span className="block text-xs text-[#5A5E63]">{engagementRow.learners7d} finished work</span> : null}
                </td>
                <td className={`${ADMIN_TD} text-xs text-[#5A5E63]`}>{formatShortDay(school.lastActive)}</td>
                <td className={ADMIN_TD}>{isRenewed === null ? "—" : <Chip tone={isRenewed ? "good" : "neutral"}>{isRenewed ? "Signed" : "Not yet"}</Chip>}</td>
                <td className={`${ADMIN_TD} w-8`}><Link href={href} aria-label={`Open ${school.name}`}><ChevronRight className="h-4 w-4 text-[#C9CCC6]" aria-hidden="true" /></Link></td>
              </tr>
            );
          })}
        </AdminTable>
      </div>
    </>
  );
}
