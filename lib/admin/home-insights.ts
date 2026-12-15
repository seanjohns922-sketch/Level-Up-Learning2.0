/**
 * Home-user insights for the platform owner: how long families use RELIQ, how often, and who is drifting
 * away. The database returns plain facts per child per Melbourne day (get_platform_admin_home_insights);
 * everything here is pure arithmetic on those facts, so it is tested without a database
 * (scripts/admin-home-insights-test.mjs).
 *
 * Where the minutes come from:
 *   - learning minutes: focused time on learning pages. The older tracker (student_activity_daily) has
 *     history but only runs on the Number Nexus / Measurelands lesson, session and test pages; the usage
 *     heartbeat (student_usage_sessions) covers every realm's lessons and quizzes but only from the day it
 *     went live. Both stop counting when the child stops using the page, so each day takes the larger of
 *     the two rather than adding them (see learningMinutes);
 *   - app, play and other minutes, and sessions: the usage heartbeat only. Before it went live these
 *     read as zero, never as an estimate.
 */

export type DayFacts = {
  d: string;
  /** Learning minutes (focused time on learning pages). */
  lm: number;
  /** App minutes from the usage heartbeat, split into lu learning, pl play and ot other. */
  um: number;
  lu: number;
  pl: number;
  ot: number;
  /** Sessions started, sign-ins, lessons, quizzes and tests. */
  s: number;
  si: number;
  l: number;
  q: number;
  a: number;
};

export type InsightChild = {
  studentId: string;
  name: string;
  yearLevel: string | null;
  createdAt: string;
  archived: boolean;
  levelsPending: boolean;
  schoolName: string | null;
  segment: "home_only" | "school_and_home";
  homeStatus: string;
  homeCurrent: boolean;
  billingStatus: string;
  homeStartedAt: string;
  homeEndsAt: string | null;
  firstLearningAt: string | null;
  lastSeenAt: string | null;
  device: string | null;
  streak: number | null;
  /** Mondays (YYYY-MM-DD) of every week with any activity, all time. */
  activeWeeks: string[];
  days: DayFacts[];
  realms: Array<{ realmId: string; workingLevel: string; currentWeek: number | null }>;
  parentIds: string[];
};

export type InsightParent = {
  userId: string;
  name: string | null;
  email: string | null;
  status: string;
  createdAt: string;
  lastSignInAt: string | null;
};

export type HomeInsightsSnapshot = {
  generatedAt: string;
  timezone: string;
  today: string;
  fromDate: string;
  usageTrackedSince: string | null;
  learningTimeTrackedSince: string | null;
  children: InsightChild[];
  parents: InsightParent[];
  waitlist: { total: number; last7Days: number };
};

/** Seen in the last week is active; one to two weeks is quiet; longer is lapsed. */
export const QUIET_AFTER_DAYS = 7;
export const LAPSED_AFTER_DAYS = 14;
/** A family that has not started learning this many days after joining needs a nudge. */
export const NOT_STARTED_NUDGE_DAYS = 3;

export type EngagementStatus = "active" | "quiet" | "lapsed" | "not_started";

export const STATUS_LABEL: Record<EngagementStatus, string> = {
  active: "Active",
  quiet: "Gone quiet",
  lapsed: "Lapsed",
  not_started: "Not started",
};

const DAY_MS = 86400000;

/** Days from date a to date b (both YYYY-MM-DD, or an ISO time read as its UTC date). */
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / DAY_MS);
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date.slice(0, 10)) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday of the week holding this date. */
export function weekStart(date: string) {
  const day = new Date(Date.parse(date.slice(0, 10))).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

/** A Melbourne calendar date for an ISO time. */
export function melbourneDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date(iso));
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** A day's learning minutes: the larger of the two trackers, which measure the same kind of time. */
export function learningMinutes(day: Pick<DayFacts, "lm" | "lu">) {
  return Math.max(day.lm, day.lu);
}

export function isActiveDay(day: DayFacts) {
  return day.lm > 0 || day.um > 0 || day.s > 0 || day.si > 0 || day.l > 0 || day.q > 0 || day.a > 0;
}

export type Totals = {
  learningMinutes: number;
  appMinutes: number;
  appLearningMinutes: number;
  playMinutes: number;
  otherMinutes: number;
  sessions: number;
  signIns: number;
  lessons: number;
  quizzes: number;
  tests: number;
  activeDays: number;
};

/** Sums the facts for the `days` days ending today. Days are counted once even across several children. */
export function totalsFor(dayLists: ReadonlyArray<ReadonlyArray<DayFacts>>, today: string, days: number): Totals {
  const from = addDays(today, -(days - 1));
  const activeDates = new Set<string>();
  const totals: Totals = { learningMinutes: 0, appMinutes: 0, appLearningMinutes: 0, playMinutes: 0, otherMinutes: 0, sessions: 0, signIns: 0, lessons: 0, quizzes: 0, tests: 0, activeDays: 0 };
  for (const list of dayLists) {
    for (const day of list) {
      if (day.d < from || day.d > today) continue;
      totals.learningMinutes += learningMinutes(day);
      totals.appMinutes += day.um;
      totals.appLearningMinutes += day.lu;
      totals.playMinutes += day.pl;
      totals.otherMinutes += day.ot;
      totals.sessions += day.s;
      totals.signIns += day.si;
      totals.lessons += day.l;
      totals.quizzes += day.q;
      totals.tests += day.a;
      if (isActiveDay(day)) activeDates.add(day.d);
    }
  }
  totals.activeDays = activeDates.size;
  for (const key of ["learningMinutes", "appMinutes", "appLearningMinutes", "playMinutes", "otherMinutes"] as const) {
    totals[key] = round1(totals[key]);
  }
  return totals;
}

export function childStatus(child: Pick<InsightChild, "firstLearningAt" | "lastSeenAt">, today: string): EngagementStatus {
  if (!child.firstLearningAt) return "not_started";
  if (!child.lastSeenAt) return "lapsed";
  const quietFor = daysBetween(melbourneDate(child.lastSeenAt), today);
  if (quietFor < QUIET_AFTER_DAYS) return "active";
  if (quietFor < LAPSED_AFTER_DAYS) return "quiet";
  return "lapsed";
}

const STATUS_RANK: Record<EngagementStatus, number> = { active: 0, quiet: 1, lapsed: 2, not_started: 3 };

export type HomeFamilyInsight = {
  key: string;
  parents: InsightParent[];
  children: InsightChild[];
  status: EngagementStatus;
  joinedAt: string;
  lastSeenAt: string | null;
  daysQuiet: number | null;
  week: Totals;
  previousWeek: Totals;
  month: Totals;
  /** Average learning minutes per week over the last four weeks. */
  learningMinutesPerWeek: number;
  /** Average session length over the last four weeks, from the usage heartbeat. */
  averageSessionMinutes: number | null;
  devices: string[];
  bestStreak: number;
  needsAttention: boolean;
  attentionReason: string | null;
};

/**
 * Groups items into households: items sharing any parent are one family, so two parents of the same
 * child are never counted twice. Items with no parent come back on their own in `unlinked`.
 */
export function groupByParents<T>(items: ReadonlyArray<T>, parentKeys: (item: T) => ReadonlyArray<string>) {
  const root = new Map<string, string>();
  const find = (key: string): string => {
    const parent = root.get(key) ?? key;
    if (parent === key) return key;
    const top = find(parent);
    root.set(key, top);
    return top;
  };
  const linked: Array<{ item: T; keys: ReadonlyArray<string> }> = [];
  const unlinked: T[] = [];
  for (const item of items) {
    const keys = parentKeys(item);
    if (keys.length === 0) {
      unlinked.push(item);
      continue;
    }
    keys.forEach((key) => root.set(key, root.get(key) ?? key));
    keys.slice(1).forEach((key) => {
      const [a, b] = [find(keys[0]), find(key)];
      if (a !== b) root.set(b, a);
    });
    linked.push({ item, keys });
  }
  const groups = new Map<string, { keys: Set<string>; items: T[] }>();
  for (const { item, keys } of linked) {
    const groupKey = find(keys[0]);
    const group = groups.get(groupKey) ?? { keys: new Set<string>(), items: [] as T[] };
    keys.forEach((key) => group.keys.add(key));
    group.items.push(item);
    groups.set(groupKey, group);
  }
  return { groups: [...groups.entries()].map(([key, group]) => ({ key, keys: [...group.keys], items: group.items })), unlinked };
}

function familyInsight(key: string, parents: InsightParent[], children: InsightChild[], today: string): HomeFamilyInsight {
  const days = children.map((child) => child.days);
  const statuses = children.map((child) => childStatus(child, today));
  const status = children.length === 0
    ? "not_started"
    : statuses.reduce((best, next) => (STATUS_RANK[next] < STATUS_RANK[best] ? next : best), "not_started" as EngagementStatus);
  const joinedAt = [...parents.map((parent) => parent.createdAt), ...children.map((child) => child.homeStartedAt)].sort()[0] ?? today;
  const lastSeenAt = children.map((child) => child.lastSeenAt).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const month = totalsFor(days, today, 28);
  const daysSinceJoining = daysBetween(melbourneDate(joinedAt), today);
  const daysQuiet = lastSeenAt ? daysBetween(melbourneDate(lastSeenAt), today) : null;
  const attentionReason = children.length === 0
    ? (daysSinceJoining >= NOT_STARTED_NUDGE_DAYS ? `Joined ${daysSinceJoining} days ago and never added a child` : null)
    : status === "not_started"
      ? (daysSinceJoining >= NOT_STARTED_NUDGE_DAYS
        ? (children.some((child) => child.levelsPending) ? "Starting levels never confirmed" : `No lesson in ${daysSinceJoining} days since joining`)
        : null)
      : status === "quiet" || status === "lapsed"
        ? `Nothing for ${daysQuiet} days`
        : null;
  return {
    key,
    parents,
    children,
    status,
    joinedAt,
    lastSeenAt,
    daysQuiet,
    week: totalsFor(days, today, 7),
    previousWeek: totalsFor(days, addDays(today, -7), 7),
    month,
    learningMinutesPerWeek: round1(month.learningMinutes / 4),
    averageSessionMinutes: month.sessions > 0 ? round1(month.appMinutes / month.sessions) : null,
    devices: [...new Set(children.map((child) => child.device).filter((value): value is string => Boolean(value)))],
    bestStreak: Math.max(0, ...children.map((child) => child.streak ?? 0)),
    needsAttention: attentionReason !== null,
    attentionReason,
  };
}

/** Every household: children grouped by shared parents, plus parent accounts that have no child yet. */
export function buildFamilies(snapshot: HomeInsightsSnapshot): HomeFamilyInsight[] {
  const parentsById = new Map(snapshot.parents.map((parent) => [parent.userId, parent]));
  const children = snapshot.children.filter((child) => !child.archived);
  const { groups, unlinked } = groupByParents(children, (child) => child.parentIds);
  const linkedParents = new Set(groups.flatMap((group) => group.keys));
  const families = [
    ...groups.map((group) => familyInsight(
      group.key,
      group.keys.map((id) => parentsById.get(id)).filter((parent): parent is InsightParent => Boolean(parent)),
      group.items,
      snapshot.today,
    )),
    ...unlinked.map((child) => familyInsight(`child:${child.studentId}`, [], [child], snapshot.today)),
    ...snapshot.parents
      .filter((parent) => !linkedParents.has(parent.userId))
      .map((parent) => familyInsight(`parent:${parent.userId}`, [parent], [], snapshot.today)),
  ];
  return families.sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
}

export type WeekPoint = {
  weekStart: string;
  partial: boolean;
  activeLearners: number;
  learningMinutes: number;
  playMinutes: number;
  appMinutes: number;
  lessons: number;
  quizzes: number;
};

/** Monday-to-Sunday weeks, oldest first, ending with the week so far. */
export function weeklyTrend(children: ReadonlyArray<InsightChild>, today: string, weeks: number): WeekPoint[] {
  const thisWeek = weekStart(today);
  const points: WeekPoint[] = Array.from({ length: weeks }, (_, index) => ({
    weekStart: addDays(thisWeek, -7 * (weeks - 1 - index)),
    partial: index === weeks - 1,
    activeLearners: 0, learningMinutes: 0, playMinutes: 0, appMinutes: 0, lessons: 0, quizzes: 0,
  }));
  const byWeek = new Map(points.map((point) => [point.weekStart, point]));
  for (const child of children) {
    const activeIn = new Set<string>();
    for (const day of child.days) {
      const point = byWeek.get(weekStart(day.d));
      if (!point || day.d > today) continue;
      point.learningMinutes += learningMinutes(day);
      point.playMinutes += day.pl;
      point.appMinutes += day.um;
      point.lessons += day.l;
      point.quizzes += day.q;
      if (isActiveDay(day)) activeIn.add(point.weekStart);
    }
    activeIn.forEach((week) => { byWeek.get(week)!.activeLearners += 1; });
  }
  return points.map((point) => ({ ...point, learningMinutes: Math.round(point.learningMinutes), playMinutes: Math.round(point.playMinutes), appMinutes: Math.round(point.appMinutes) }));
}

export type FunnelStep = { key: string; label: string; count: number; detail: string };

/** Households through sign-up: account, child added, levels confirmed, first lesson, still learning in week two. */
export function signupFunnel(families: ReadonlyArray<HomeFamilyInsight>, today: string): FunnelStep[] {
  const withChild = families.filter((family) => family.children.length > 0);
  const confirmed = withChild.filter((family) => family.children.some((child) => !child.levelsPending));
  const started = withChild.filter((family) => family.children.some((child) => child.firstLearningAt));
  const oldEnough = started.filter((family) => daysBetween(melbourneDate(family.joinedAt), today) >= 14);
  const weekTwo = oldEnough.filter((family) => {
    const from = addDays(melbourneDate(family.joinedAt), 7);
    const to = addDays(from, 6);
    return family.children.some((child) => child.days.some((day) => day.d >= from && day.d <= to && isActiveDay(day)));
  });
  const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}% of the step before` : "None yet");
  return [
    { key: "account", label: "Parent account", count: families.length, detail: "Households that signed up" },
    { key: "child", label: "Child added", count: withChild.length, detail: share(withChild.length, families.length) },
    { key: "levels", label: "Levels confirmed", count: confirmed.length, detail: share(confirmed.length, withChild.length) },
    { key: "first", label: "First lesson", count: started.length, detail: share(started.length, confirmed.length) },
    { key: "week2", label: "Learning in week 2", count: weekTwo.length, detail: `${weekTwo.length} of ${oldEnough.length} who started at least 2 weeks ago` },
  ];
}

export type CohortRow = { weekStart: string; families: number; retention: Array<number | null> };

/** Households by the week they joined: the share with any activity in each week since (null = not reached yet). */
export function cohortRetention(families: ReadonlyArray<HomeFamilyInsight>, today: string, weeks: number): CohortRow[] {
  const thisWeek = weekStart(today);
  const cohorts = new Map<string, HomeFamilyInsight[]>();
  for (const family of families) {
    const start = weekStart(melbourneDate(family.joinedAt));
    if (daysBetween(start, thisWeek) >= weeks * 7) continue;
    cohorts.set(start, [...(cohorts.get(start) ?? []), family]);
  }
  return [...cohorts.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([start, members]) => ({
      weekStart: start,
      families: members.length,
      retention: Array.from({ length: weeks }, (_, offset) => {
        const week = addDays(start, offset * 7);
        if (week > thisWeek) return null;
        const active = members.filter((family) => family.children.some((child) => child.activeWeeks.includes(week))).length;
        return Math.round((active / members.length) * 100);
      }),
    }));
}

/** Families to contact, the most recoverable first: gone quiet, then not started, then lapsed. */
export function familiesNeedingAttention(families: ReadonlyArray<HomeFamilyInsight>) {
  const order: Record<EngagementStatus, number> = { quiet: 0, not_started: 1, lapsed: 2, active: 3 };
  return families
    .filter((family) => family.needsAttention)
    .sort((a, b) => order[a.status] - order[b.status] || (a.daysQuiet ?? 0) - (b.daysQuiet ?? 0));
}

/** Minutes as "1 h 5 min", "12 min" or "0 min". */
export function formatMinutes(minutes: number) {
  const whole = Math.round(minutes);
  if (whole < 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export const DEVICE_LABEL: Record<string, string> = { ipad: "iPad", tablet: "Tablet", phone: "Phone", computer: "Computer", unknown: "Unknown" };

/** A short duration for headline figures: "45 min", "1.2 h", "41 h". */
export function formatDuration(minutes: number) {
  if (Math.round(minutes) < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  return `${hours >= 10 ? Math.round(hours) : Math.round(hours * 10) / 10} h`;
}
