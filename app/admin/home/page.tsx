import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ADMIN_TD,
  AdminCard,
  AdminFilterLinks,
  AdminNotice,
  AdminPageHeading,
  AdminTable,
  AdminTableHeader,
  Chip,
  type ChipTone,
  KpiBand,
  Meter,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { CohortGrid, ColumnChart } from "@/components/admin/AdminCharts";
import { SERIES_COLOURS } from "@/components/admin/chart-colours";
import { formatShortDay, realmPosition } from "@/components/admin/admin-format";
import {
  DEVICE_LABEL,
  type EngagementStatus,
  type HomeFamilyInsight,
  LAPSED_AFTER_DAYS,
  QUIET_AFTER_DAYS,
  STATUS_LABEL,
  addDays,
  buildFamilies,
  cohortRetention,
  familiesNeedingAttention,
  formatDuration,
  formatMinutes,
  signupFunnel,
  totalsFor,
  weeklyTrend,
} from "@/lib/admin/home-insights";
import { reminderEmail, reminderMailto } from "@/lib/admin/reminder-email";
import { loadPlatformHomeInsights } from "@/lib/platform-admin-server";

/**
 * Home users: how long families use RELIQ, how often, who is drifting away and how sign-ups turn into
 * learners. Schools have their own pages; this one is only about home access.
 */

const TREND_WEEKS = 12;
const COHORT_WEEKS = 8;

type View = "all" | EngagementStatus;
type Sort = "newest" | "most_time" | "least_recent";
const VIEWS: ReadonlyArray<readonly [View, string]> = [["all", "All"], ["active", "Active"], ["quiet", "Gone quiet"], ["lapsed", "Lapsed"], ["not_started", "Not started"]];
const SORTS: ReadonlyArray<readonly [Sort, string]> = [["newest", "Newest"], ["most_time", "Most time"], ["least_recent", "Longest quiet"]];
const STATUS_TONE: Record<EngagementStatus, ChipTone> = { active: "good", quiet: "warn", lapsed: "alert", not_started: "neutral" };

const WEEK_LABEL = new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", day: "numeric", month: "short" });
const weekLabel = (date: string) => WEEK_LABEL.format(new Date(`${date}T00:00:00Z`));

function parentLine(family: HomeFamilyInsight) {
  const first = family.parents[0];
  if (!first) return { name: "No parent linked", email: null, href: null };
  const others = family.parents.length > 1 ? ` + ${family.parents.length - 1}` : "";
  return { name: `${first.name || first.email || "Parent"}${others}`, email: first.email, href: `/admin/users/adults/${first.userId}` };
}

function change(now: number, before: number) {
  if (Math.round(now) === Math.round(before)) return null;
  return now > before ? { text: `▲ ${formatMinutes(now - before)}`, up: true } : { text: `▼ ${formatMinutes(before - now)}`, up: false };
}

function sortFamilies(families: HomeFamilyInsight[], sort: Sort) {
  if (sort === "most_time") return [...families].sort((a, b) => b.month.learningMinutes - a.month.learningMinutes);
  if (sort === "least_recent") return [...families].sort((a, b) => (b.daysQuiet ?? Infinity) - (a.daysQuiet ?? Infinity));
  return families;
}

function FamilyName({ family }: { family: HomeFamilyInsight }) {
  const parent = parentLine(family);
  return (
    <>
      {parent.href ? <Link href={parent.href} className="font-bold hover:underline">{parent.name}</Link> : <span className="font-bold">{parent.name}</span>}
      <p className="text-xs text-[#5A5E63]">{parent.email ?? "No email"}</p>
    </>
  );
}

/** Opens a ready-written reminder in the admin's own mail app; nothing is sent until they press send. */
function ReminderLink({ family }: { family: HomeFamilyInsight }) {
  const email = reminderEmail(family);
  if (!email) return <span className="text-xs text-[#858585]">No email</span>;
  return <a className={adminButton("secondary", "sm")} href={reminderMailto(email)} title={email.subject}>Email reminder</a>;
}

export default async function PlatformHomeUsersInsightsPage({ searchParams }: { searchParams: Promise<{ view?: string; sort?: string }> }) {
  const params = await searchParams;
  const view: View = VIEWS.some(([value]) => value === params.view) ? (params.view as View) : "all";
  const sort: Sort = SORTS.some(([value]) => value === params.sort) ? (params.sort as Sort) : "newest";

  const heading = (
    <AdminPageHeading
      eyebrow="People"
      title="Home users"
      detail="How long home families use RELIQ, how often, and who is drifting away. All times are Melbourne time."
      action={<>
        <Link href="/admin/families" className={adminButton("secondary")}>Families &amp; billing</Link>
        <Link href="/admin/home/users" className={adminButton("secondary")}>Contact list</Link>
      </>}
    />
  );

  const result = await loadPlatformHomeInsights(TREND_WEEKS * 7)
    .then((data) => ({ data, failed: false }))
    .catch((error) => {
      console.error("[PlatformHomeUsersInsightsPage] home insights failed", error);
      return { data: null, failed: true };
    });
  if (!result.failed && !result.data) redirect("/login");
  if (!result.data) {
    return (
      <>
        {heading}
        <AdminNotice tone="warn" title="Home insights are not available yet.">
          This page needs the database update 20261216120000_admin_home_insights_and_controls.sql. The contact list and Families &amp; billing still work.
        </AdminNotice>
      </>
    );
  }

  const { snapshot } = result.data;
  const today = snapshot.today;
  const families = buildFamilies(snapshot);
  const current = snapshot.children.filter((child) => !child.archived && child.homeCurrent);
  const currentDays = current.map((child) => child.days);
  const familiesWithChildren = families.filter((family) => family.children.length > 0);
  const activeFamilies = familiesWithChildren.filter((family) => family.status === "active");
  const week = totalsFor(currentDays, today, 7);
  const lastWeek = totalsFor(currentDays, addDays(today, -7), 7);
  const month = totalsFor(currentDays, today, 28);
  const learnersThisWeek = current.filter((child) => totalsFor([child.days], today, 7).activeDays > 0).length;
  const minutesPerLearner = learnersThisWeek ? week.learningMinutes / learnersThisWeek : 0;
  const attention = familiesNeedingAttention(families);
  const trend = weeklyTrend(current, today, TREND_WEEKS);
  const funnel = signupFunnel(families, today);
  const cohorts = cohortRetention(families, today, COHORT_WEEKS);
  const usageSince = snapshot.usageTrackedSince ? formatShortDay(snapshot.usageTrackedSince) : null;
  const deviceCounts = new Map<string, number>();
  current.forEach((child) => { if (child.device) deviceCounts.set(child.device, (deviceCounts.get(child.device) ?? 0) + 1); });
  const deviceTotal = [...deviceCounts.values()].reduce((sum, count) => sum + count, 0);
  const appSplit = month.appMinutes > 0
    ? ([["Learning", month.appLearningMinutes], ["Play: hub, worlds, battles", month.playMinutes], ["Menus and other", month.otherMinutes]] as const)
    : null;
  const weekChange = change(week.learningMinutes, lastWeek.learningMinutes);

  const shown = sortFamilies(families.filter((family) => view === "all" || family.status === view), sort);
  const filterHref = (next: { view?: View; sort?: Sort }) => {
    const query = new URLSearchParams();
    if ((next.view ?? view) !== "all") query.set("view", next.view ?? view);
    if ((next.sort ?? sort) !== "newest") query.set("sort", next.sort ?? sort);
    return query.size ? `/admin/home?${query}` : "/admin/home";
  };
  const trendColumns = (values: (point: (typeof trend)[number]) => number[]) =>
    trend.map((point) => ({ key: point.weekStart, label: weekLabel(point.weekStart), note: point.partial ? "so far" : undefined, values: values(point) }));

  return (
    <>
      {heading}

      <KpiBand
        label="Home users at a glance"
        items={[
          { label: "Families", value: familiesWithChildren.length, detail: `${activeFamilies.length} active this week · ${families.length - familiesWithChildren.length} no child yet` },
          { label: "Children learning", value: learnersThisWeek, detail: `of ${current.length} with home access, last 7 days` },
          { label: "Time per child", value: formatDuration(minutesPerLearner), detail: "learning, last 7 days, per active child" },
          { label: "All home learning", value: formatDuration(week.learningMinutes), detail: weekChange ? `${weekChange.text} on the week before` : "Same as the week before", positive: weekChange?.up },
          { label: "Need attention", value: attention.length, detail: "Quiet, lapsed or never started" },
        ]}
      />

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <AdminCard
          title="Time in RELIQ each week"
          detail={usageSince ? `Learning on lesson, quiz and test pages; play in the hub, worlds and battles (play recorded since ${usageSince}).` : "Learning on lesson, quiz and test pages. Play time starts recording when the usage update goes live."}
        >
          <ColumnChart
            title="Minutes per week, home learners"
            unit="min"
            series={[{ name: "Learning", colour: SERIES_COLOURS.learning }, { name: "Play", colour: SERIES_COLOURS.play }]}
            columns={trendColumns((point) => [point.learningMinutes, point.playMinutes])}
          />
        </AdminCard>
        <AdminCard title="Children active each week" detail="Children with home access who did anything in RELIQ that week.">
          <ColumnChart
            title="Active home learners per week"
            unit="children"
            series={[{ name: "Active children", colour: SERIES_COLOURS.learning }]}
            columns={trendColumns((point) => [point.activeLearners])}
          />
        </AdminCard>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <AdminCard title="Sign-up funnel" detail="Every household, from account to a second week of learning.">
          <ol className="space-y-3">
            {funnel.map((step) => (
              <li key={step.key}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-bold">{step.label}</span>
                  <span className="font-display font-black tabular-nums">{step.count}</span>
                </div>
                <Meter percent={funnel[0].count ? (step.count / funnel[0].count) * 100 : 0} label={`${step.label}: ${step.count}`} />
                <p className="mt-1 text-xs text-[#5A5E63]">{step.detail}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-xl bg-[#F4F5F1] px-3 py-2 text-xs text-[#5A5E63]">
            <b className="text-[#121314]">{snapshot.waitlist.total}</b> on the reliq.au waiting list · {snapshot.waitlist.last7Days} joined in the last 7 days
          </p>
        </AdminCard>

        <AdminCard title="Last 28 days" detail="All children with home access.">
          <dl className="grid grid-cols-2 gap-3">
            {([
              ["Learning time", formatDuration(month.learningMinutes)],
              ["Days with activity", `${month.activeDays} of 28`],
              ["Lessons", month.lessons],
              ["Weekly quizzes", month.quizzes],
              ["Sessions", usageSince ? month.sessions : "—"],
              ["Average session", usageSince && month.sessions ? formatDuration(month.appMinutes / month.sessions) : "—"],
            ] as const).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F4F5F1] p-3">
                <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-[#5A5E63]">{label}</dt>
                <dd className="mt-1 font-display text-xl font-black tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-[#5A5E63]">{month.signIns} child sign-ins in 28 days.</p>
        </AdminCard>

        <AdminCard title="Learning or playing?" detail={usageSince ? `Share of app time over 28 days, recorded since ${usageSince}.` : "Appears once the usage update is live."}>
          {appSplit ? (
            <ul className="space-y-3">
              {appSplit.map(([label, minutes]) => (
                <li key={label}>
                  <div className="mb-1 flex justify-between gap-3 text-sm"><span className="font-bold">{label}</span><span className="whitespace-nowrap tabular-nums text-[#5A5E63]">{Math.round((minutes / month.appMinutes) * 100)}% · {formatMinutes(minutes)}</span></div>
                  <Meter percent={(minutes / month.appMinutes) * 100} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-[#5A5E63]">No app time recorded yet.</p>}
          <p className="mt-5 text-[10px] font-black uppercase tracking-[0.16em] text-[#858585]">Main device per child</p>
          {deviceTotal ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {[...deviceCounts.entries()].sort((a, b) => b[1] - a[1]).map(([device, count]) => (
                <li key={device}><Chip>{DEVICE_LABEL[device] ?? device} · {Math.round((count / deviceTotal) * 100)}%</Chip></li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-[#5A5E63]">Not recorded yet.</p>}
        </AdminCard>
      </div>

      <div className="mt-5">
        <AdminTable
          columns={["Family", "Children", "Why", "Last seen", ""]}
          minWidthClass="min-w-[820px]"
          isEmpty={attention.length === 0}
          empty="Every family is learning. Nobody needs a nudge right now."
          header={<AdminTableHeader title={`Needs attention · ${attention.length}`} detail="Gone quiet first, as they are the easiest to win back; then families who never started, then lapsed." />}
          footer={attention.length > 12 ? <p className="border-t border-[#E3E5E0] px-5 py-3 text-xs text-[#5A5E63]"><Link href={filterHref({ view: "quiet" })} className="font-black text-[#3D6600] hover:underline">{attention.length - 12} more in the families table</Link></p> : null}
        >
          {attention.slice(0, 12).map((family) => (
            <tr key={family.key} className="hover:bg-[#FAFBF8]">
              <td className={ADMIN_TD}><FamilyName family={family} /></td>
              <td className={ADMIN_TD}>{family.children.length ? family.children.map((child) => child.name.split(" ")[0]).join(", ") : <span className="text-[#858585]">None added</span>}</td>
              <td className={ADMIN_TD}><span className="flex flex-wrap items-center gap-2"><Chip tone={STATUS_TONE[family.status]}>{STATUS_LABEL[family.status]}</Chip><span className="text-xs text-[#5A5E63]">{family.attentionReason}</span></span></td>
              <td className={`${ADMIN_TD} text-xs text-[#5A5E63]`}>{formatShortDay(family.lastSeenAt, "Never")}</td>
              <td className={`${ADMIN_TD} text-right`}>
                <span className="inline-flex items-center gap-4">
                  <ReminderLink family={family} />
                  <Link className="text-xs font-black text-[#3D6600] hover:underline" href={family.children[0] ? `/admin/users/students/${family.children[0].studentId}` : `/admin/users/adults/${family.parents[0]?.userId}`}>Open</Link>
                </span>
              </td>
            </tr>
          ))}
        </AdminTable>
      </div>

      <div className="mt-5">
        <AdminCard title="Retention by joining week" detail="Share of the families who joined that week who did anything in RELIQ in each week since. Week 0 is the week they joined.">
          {cohorts.length ? <CohortGrid weeks={COHORT_WEEKS} rows={cohorts.map((row) => ({ label: weekLabel(row.weekStart), families: row.families, retention: row.retention }))} /> : <p className="text-sm text-[#5A5E63]">No families joined in the last {COHORT_WEEKS} weeks.</p>}
        </AdminCard>
      </div>

      <div className="mt-5">
        <AdminTable
          columns={["Family", "Children and realms", "Status", "Learning · 7 days", "Per week", "Active days · 28", "Sessions · 28", "Lessons · quizzes · 28", "Best streak", "Last seen"]}
          minWidthClass="min-w-[1320px]"
          isEmpty={shown.length === 0}
          empty="No families match this view."
          header={
            <AdminTableHeader title="Families" detail={`${shown.length} of ${families.length} · per week is the four-week average`}>
              <AdminFilterLinks label="Filter families" options={VIEWS} current={view} href={(value) => filterHref({ view: value })} />
              <AdminFilterLinks label="Sort families" options={SORTS} current={sort} href={(value) => filterHref({ sort: value })} />
            </AdminTableHeader>
          }
        >
          {shown.map((family) => {
            const delta = change(family.week.learningMinutes, family.previousWeek.learningMinutes);
            return (
              <tr key={family.key} className="align-top hover:bg-[#FAFBF8]">
                <td className={`${ADMIN_TD} align-top`}>
                  <FamilyName family={family} />
                  <p className="text-xs text-[#858585]">Joined {formatShortDay(family.joinedAt)}{family.devices.length ? ` · ${family.devices.map((device) => DEVICE_LABEL[device] ?? device).join(", ")}` : ""}</p>
                </td>
                <td className={`${ADMIN_TD} align-top`}>
                  {family.children.length === 0 ? <span className="text-[#858585]">No child added</span> : (
                    <ul className="space-y-1.5">
                      {family.children.map((child) => (
                        <li key={child.studentId}>
                          <Link href={`/admin/users/students/${child.studentId}`} className="font-bold hover:underline">{child.name}</Link>
                          <span className="ml-1.5 text-xs text-[#5A5E63]">{child.yearLevel ?? ""}{child.segment === "school_and_home" ? ` · ${child.schoolName ?? "school"}` : ""}</span>
                          <p className="text-xs text-[#858585]">{child.levelsPending ? "Levels not confirmed" : child.realms.length ? child.realms.map(realmPosition).join(", ") : "Not placed"}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className={`${ADMIN_TD} align-top`}><Chip tone={STATUS_TONE[family.status]}>{STATUS_LABEL[family.status]}</Chip></td>
                <td className={`${ADMIN_TD} align-top whitespace-nowrap tabular-nums`}>
                  <b>{formatMinutes(family.week.learningMinutes)}</b>
                  {delta ? <p className={`text-xs ${delta.up ? "text-[#3D6600]" : "text-[#B42318]"}`}>{delta.text}</p> : null}
                </td>
                <td className={`${ADMIN_TD} align-top whitespace-nowrap tabular-nums`}>{formatMinutes(family.learningMinutesPerWeek)}</td>
                <td className={`${ADMIN_TD} align-top whitespace-nowrap tabular-nums`}>{family.month.activeDays}</td>
                <td className={`${ADMIN_TD} align-top whitespace-nowrap tabular-nums`}>
                  {usageSince ? <>{family.month.sessions}{family.averageSessionMinutes !== null ? <p className="text-xs text-[#5A5E63]">avg {formatMinutes(family.averageSessionMinutes)}</p> : null}</> : "—"}
                </td>
                <td className={`${ADMIN_TD} align-top whitespace-nowrap tabular-nums`}>{family.month.lessons} · {family.month.quizzes}</td>
                <td className={`${ADMIN_TD} align-top whitespace-nowrap tabular-nums`}>{family.bestStreak ? `${family.bestStreak} days` : "—"}</td>
                <td className={`${ADMIN_TD} align-top text-xs text-[#5A5E63]`}>
                  {formatShortDay(family.lastSeenAt, "Never")}
                  {family.needsAttention ? <div className="mt-2"><ReminderLink family={family} /></div> : null}
                </td>
              </tr>
            );
          })}
        </AdminTable>
      </div>

      <div className="mt-5">
        <AdminNotice title="Where these numbers come from">
          Learning time is focused time on lesson, quiz and test pages: the clock stops when the tab is hidden or nobody has used the page for a minute or two.
          Before the usage heartbeat it came only from Number Nexus and Measurelands lesson, session and test pages, so earlier weeks undercount the other realms; each day now takes the larger of the two trackers.
          Sessions, play time and devices come from a once-a-minute heartbeat{usageSince ? `, recorded since ${usageSince}` : " that starts with the usage update"}; earlier weeks show no play time rather than a guess.
          Active means anything that day: a sign-in, a session, learning time or finished work. A family has gone quiet after {QUIET_AFTER_DAYS} days with nothing and has lapsed after {LAPSED_AFTER_DAYS}.
        </AdminNotice>
      </div>
    </>
  );
}
