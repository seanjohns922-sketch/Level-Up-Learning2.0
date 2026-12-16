import { cookies } from "next/headers";
import { cache } from "react";
import type { DayFacts, HomeInsightsSnapshot } from "@/lib/admin/home-insights";
import { verifyAdultAccessToken } from "@/lib/school-platform-server";

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "@/lib/supabase-config";

export const PLATFORM_ADMIN_COOKIE = "lul_platform_admin_access";

export type PlatformAdminContext = {
  allowed: boolean;
  userId?: string;
  role?: "platform_owner";
  displayName?: string;
  email?: string | null;
};

export type PlatformOverview = {
  schools: { total: number; active: number; trial: number; paused: number };
  students: {
    total: number;
    schoolOnly: number;
    schoolAndHome: number;
    homeOnly: number;
    inactive: number;
    parentsLinked: number;
    parentLinkedNoHome: number;
    freeHome: number;
  };
  people: { educators: number; parents: number };
  seats: { limit: number; used: number; available: number };
  activity: { activeThisWeek: number };
  generatedAt: string;
};

export type PlatformSchoolSummary = {
  id: string;
  name: string;
  code: string;
  status: string;
  academicYear: string | null;
  calendarYear: number | null;
  seatLimit: number;
  used: number;
  available: number;
  students: number;
  educators: number;
  schoolAdmins: number;
  parentsLinked: number;
  homeUsers: number;
  homeActivationPercent: number;
  utilisationPercent: number;
  lastActive: string | null;
  billingStatus: string;
  licenceEndDate: string | null;
  attention: string[];
};

export type PlatformSchoolDetail = {
  school: {
    id: string;
    name: string;
    code: string;
    state: string | null;
    sector: string | null;
    status: string;
    operationalStatus: string;
    archivedAt: string | null;
    archivedBy: string | null;
    archiveReason: string | null;
    pausedAt: string | null;
    pauseReason: string | null;
    previousLicenceStatus: string | null;
  };
  licence: {
    id: string;
    academicYearId: string;
    academicYear: string;
    calendarYear: number;
    status: string;
    seatLimit: number;
    used: number;
    available: number;
    utilisationPercent: number;
    startDate: string;
    endDate: string;
    billingStatus: string;
    pricePerSeat: number | null;
    contractValue: number | null;
    notes: string | null;
  };
  people: {
    students: number;
    historicalStudents: number;
    educators: number;
    historicalEducators: number;
    schoolAdmins: number;
    parentsLinked: number;
  };
  home: {
    schoolOnly: number;
    schoolAndHome: number;
    parentLinkedNoHome: number;
    freeHomeAccess: number;
  };
  activity: {
    activeToday: number;
    submittedWorkToday?: number;
    sessionOnlyToday?: number;
    activeTodayStudents?: Array<{
      studentId: string;
      studentName: string;
      lastActive: string;
      usedSession: boolean;
      submittedWork: boolean;
      activityTypes: Array<"session" | "lesson" | "quiz" | "assessment">;
    }>;
    activeLast7Days?: number;
    lessonsLast7Days?: number;
    quizzesLast7Days?: number;
    assessmentsLast7Days?: number;
    activeThisWeek: number;
    lessonsThisWeek: number;
    quizzesThisWeek: number;
    assessmentsThisWeek: number;
    lastActive: string | null;
  };
  administrators: Array<{
    userId: string;
    name: string;
    email: string | null;
    role: "school_admin" | "principal";
    status: "invited" | "active" | "inactive" | "revoked";
    acceptedAt: string | null;
    endedAt: string | null;
  }>;
  adminInvitations: Array<{
    id: string;
    email: string;
    role: string;
    status: "pending" | "accepted" | "expired" | "revoked";
    expiresAt: string;
    createdAt: string;
  }>;
  audit: Array<{
    id: number;
    action: string;
    reason: string | null;
    createdAt: string;
    actorUserId: string | null;
  }>;
};

export type PlatformAuditEntry = {
  id: number;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
};

export type PlatformOperationsSnapshot = {
  generatedAt: string;
  timezone: "Australia/Melbourne";
  scale: { schools: number; students: number; educators: number; parents: number; schoolSeats: number; seatsUsed: number };
  userMix: { schoolOnly: number; schoolAndHome: number; homeOnly: number; inactive: number };
  growth: { schoolStudents: number; parentLinked: number; homeActivated: number; parentLinkedNoHome: number };
  activity: { activeToday: number; active7d: number; active30d: number; previous7d: number; learners7d?: number; previous30d: number; lessonsToday: number; lessons7d: number; quizzes7d: number; assessments30d: number; newStudents7d: number; newStudents30d: number; newParentLinks7d: number; newHomeActivations7d: number };
  attention: Array<{ schoolId: string; schoolName: string; severity: "critical" | "attention" | "positive" | "information"; category: string; detail: string }>;
  recentChanges: Array<{ createdAt: string; title: string; source: string; entityId: string | null; reason: string | null }>;
};

export type PlatformGrowthSnapshot = {
  generatedAt: string;
  timezone: string;
  funnel: { schoolStudents: number; parentLinked: number; homeActivated: number; parentLinkRate: number; homeActivationRate: number; parentLinkedNoHome: number; homeOnly: number };
  schools: Array<{ schoolId: string; schoolName: string; schoolStudents: number; parentLinked: number; homeActivated: number; parentLinkedNoHome: number; schoolOnly: number; parentLinkRate: number; homeActivationRate: number }>;
};

export type PlatformEngagementSnapshot = {
  generatedAt: string;
  timezone: string;
  thresholds: { strong: number; healthy: number; low: number; inactiveDays: number };
  schools: Array<{ schoolId: string; schoolName: string; students: number; active7d: number; learners7d?: number; activePercent: number; lessons7d: number; quizzes7d: number; assessments30d: number; lessonsPerActive: number; lastActivity: string | null; status: "Strong" | "Healthy" | "Low" | "Inactive" }>;
};

export type PlatformHomeOnlySnapshot = { generatedAt: string; timezone: string; students: number; active7d: number; parents: number; events7d: number; averageActivity7d: number };

export type PlatformHomeUsersSnapshot = {
  generatedAt: string;
  timezone: string;
  totals: {
    homeUsers: number;
    homeOnly: number;
    schoolAndHome: number;
    linkedParents: number;
    parentEmails: number;
    withoutParentEmail: number;
  };
  students: Array<{
    studentId: string;
    studentName: string;
    username: string | null;
    yearLevel: string | null;
    explorerCode: string | null;
    segment: "home_only" | "school_and_home";
    schoolName: string | null;
    billingStatus: string | null;
    homeStartedAt: string | null;
    homeEndsAt: string | null;
    lastActiveAt: string | null;
    parents: Array<{
      parentUserId: string | null;
      parentName: string | null;
      parentEmail: string | null;
      relationship: string | null;
      linkedAt: string | null;
    }>;
  }>;
};

export type PlatformUserSearch = {
  items: Array<{ id: string; userType: "student" | "parent" | "educator"; name: string; identifier: string | null; explorerCode: string | null; detail: string | null; schoolName: string | null; className: string | null; segment: string; parentLinked: boolean; active: boolean; lastActivity: string | null }>;
  schools: Array<{ id: string; name: string }>;
  total: number;
  page: number;
  pageSize: number;
};

export type PlatformStudentDetail = {
  id: string; name: string; username: string | null; explorerCode: string | null; yearLevel: string | null; status: string;
  createdAt: string; segment: string;
  school: { id: string; name: string } | null;
  classes: Array<{ id: string; name: string; primary: boolean; status: string; academicYear: string | null }>;
  entitlements: Array<{ source: "school" | "home"; status: string; billingStatus: string; startsAt: string; endsAt: string | null; schoolId: string | null; academicYearId: string | null }>;
  parents: Array<{ id: string; name: string | null; email: string | null; relationship: string; linkedAt: string }>;
  realms: Array<{ realmId: string; programKey: string; workingLevel: string | null; currentWeek: number | null; pathway: string; placementComplete: boolean; requiredWeeks: number[]; updatedAt: string; lastActivity: string | null }>;
  activity: { lastActive: string | null; lessons7d: number; quizzes7d: number; assessments30d: number };
};

export type PlatformAdultDetail = { id: string; name: string | null; email: string | null; status: string; createdAt: string; lastActive: string | null; schools: Array<{ id: string; name: string; role: string; status: string }>; children: Array<{ id: string; name: string; relationship: string; status: string; schoolName: string | null; homeActive: boolean }> };

export type PlatformIdentityCentre = {
  pendingLinks: Array<{ id: string; requestType: string; studentId: string | null; studentName: string | null; schoolId: string | null; schoolName: string | null; reason: string | null; metadata: Record<string, unknown>; createdAt: string }>;
  mergeRequests: Array<{ id: string; survivorStudentId: string; survivorName: string; duplicateStudentId: string; duplicateName: string; reason: string; preview: Record<string, unknown>; createdAt: string }>;
  retiredIdentities: Array<{ studentId: string; displayName: string; mergedInto: string; mergedAt: string }>;
  recentTransfers: Array<{ id: string; studentId: string; studentName: string; fromSchoolId: string | null; fromSchoolName: string | null; toSchoolId: string; toSchoolName: string; reason: string | null; createdAt: string }>;
};

async function adminRequest<T>(
  rpc: string,
  accessToken: string,
  body: Record<string, unknown> = {},
) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${rpc}`, {
    method: "POST",
    cache: "no-store",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const details = (await response.json().catch(() => null)) as
      | { message?: string }
      | null;
    throw new Error(details?.message ?? `Platform Admin request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

async function getAdminToken() {
  const store = await cookies();
  return store.get(PLATFORM_ADMIN_COOKIE)?.value ?? "";
}

export async function verifyPlatformOwnerToken(accessToken: string) {
  const user = await verifyAdultAccessToken(accessToken);
  if (!user) return null;
  try {
    const context = await adminRequest<PlatformAdminContext>(
      "get_platform_admin_access_context",
      accessToken,
    );
    return context.allowed && context.role === "platform_owner"
      ? { user, context }
      : null;
  } catch {
    return null;
  }
}

/** Verified once per request: the admin layout and the page's loader share the result. */
export const requirePlatformOwner = cache(async () => {
  const accessToken = await getAdminToken();
  const access = await verifyPlatformOwnerToken(accessToken);
  return access ? { ...access, accessToken } : null;
});

export async function loadPlatformOverview() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const [overview, schools] = await Promise.all([
    adminRequest<PlatformOverview>("get_platform_admin_overview", access.accessToken),
    adminRequest<PlatformSchoolSummary[]>(
      "get_platform_admin_school_summaries_pa2",
      access.accessToken,
    ),
  ]);
  return { access, overview, schools };
}

export async function loadPlatformOperations() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const [snapshot, schools] = await Promise.all([
    adminRequest<PlatformOperationsSnapshot>(
      "get_platform_admin_operations_snapshot",
      access.accessToken,
    ),
    adminRequest<PlatformSchoolSummary[]>(
      "get_platform_admin_school_summaries_pa2",
      access.accessToken,
    ),
  ]);
  return { access, snapshot, schools };
}

/** Everything the admin home shows. Engagement, home users and licences are
 * optional extras: if one is unavailable the page still loads without it. */
export async function loadPlatformAdminHome() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const [snapshot, schools] = await Promise.all([
    adminRequest<PlatformOperationsSnapshot>("get_platform_admin_operations_snapshot", access.accessToken),
    adminRequest<PlatformSchoolSummary[]>("get_platform_admin_school_summaries_pa2", access.accessToken),
  ]);
  const optional = async <T,>(label: string, load: () => Promise<T>): Promise<T | null> => {
    try {
      return await load();
    } catch (error) {
      console.error(`[platform-admin] ${label} unavailable for the admin home`, error);
      return null;
    }
  };
  const current = schools.filter((school) => school.status !== "archived");
  const [engagement, homeUsers, licenceLists] = await Promise.all([
    optional("engagement", () => adminRequest<PlatformEngagementSnapshot>("get_platform_admin_engagement_snapshot", access.accessToken)),
    optional("home users", () => adminRequest<PlatformHomeUsersSnapshot>("get_platform_admin_home_users", access.accessToken)),
    Promise.all(current.map((school) => optional("licences", () => adminRequest<PlatformSchoolLicence[]>("get_platform_admin_school_licences", access.accessToken, { p_school_id: school.id })))),
  ]);
  // Null when the licence-renewal database update isn't applied (every lookup failed).
  const licences = licenceLists.every((list) => list === null)
    ? null
    : new Map(current.map((school, index) => [school.id, licenceLists[index] ?? []]));
  return { access, snapshot, schools, engagement, homeUsers, licences };
}

export async function loadPlatformGrowth() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, snapshot: await adminRequest<PlatformGrowthSnapshot>("get_platform_admin_growth_snapshot", access.accessToken) };
}

export async function loadPlatformEngagement() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, snapshot: await adminRequest<PlatformEngagementSnapshot>("get_platform_admin_engagement_snapshot", access.accessToken) };
}

export async function loadPlatformHomeOnly() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, snapshot: await adminRequest<PlatformHomeOnlySnapshot>("get_platform_admin_home_only_snapshot", access.accessToken) };
}

export async function loadPlatformHomeUsers() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, snapshot: await adminRequest<PlatformHomeUsersSnapshot>("get_platform_admin_home_users", access.accessToken) };
}

export async function searchPlatformAdminUsers(params: { query?: string; userType?: string; segment?: string; activity?: string; schoolId?: string; page?: number; pageSize?: number }) {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const results = await adminRequest<PlatformUserSearch>("search_platform_admin_users", access.accessToken, {
    p_query: params.query ?? "", p_user_type: params.userType ?? "all", p_segment: params.segment ?? "all", p_activity: params.activity ?? "all", p_school_id: params.schoolId || null, p_page: params.page ?? 1, p_page_size: params.pageSize ?? 25,
  });
  return { access, results };
}

export async function loadPlatformStudentDetail(studentId: string) {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, detail: await adminRequest<PlatformStudentDetail>("get_platform_admin_student_detail", access.accessToken, { p_student_id: studentId }) };
}

/** What an admin control can change on one student (platform_admin_student_controls). */
export type PlatformStudentControls = {
  archived: boolean;
  archivedAt: string | null;
  schoolManaged: boolean;
  username: string | null;
  levelsPending: boolean;
  openSignIns: number;
  signInLockedUntil: string | null;
  homeAccess: { status: string; billingStatus: string; startsAt: string; endsAt: string | null; current: boolean } | null;
  realms: Array<{ realmId: string; workingLevel: string; currentWeek: number | null; weekCount: number; placementComplete: boolean; learningStarted: boolean }>;
};

export type PlatformStudentTimelineItem = {
  at: string;
  kind: "lesson" | "quiz" | "test" | "sign_in" | "session" | "admin" | "account";
  detail: Record<string, string | number | boolean | null>;
};

export type PlatformStudentInsights = {
  generatedAt: string;
  fromDate: string;
  controls: PlatformStudentControls;
  days: Array<Omit<DayFacts, "um" | "si">>;
  timeline: PlatformStudentTimelineItem[];
};

export async function loadPlatformHomeInsights(days = 84) {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, snapshot: await adminRequest<HomeInsightsSnapshot>("get_platform_admin_home_insights", access.accessToken, { p_days: days }) };
}

/** One student's last 28 days, timeline and controls. Null when the insights database update is not applied yet. */
export async function loadPlatformStudentInsights(studentId: string): Promise<PlatformStudentInsights | null> {
  const access = await requirePlatformOwner();
  if (!access) return null;
  try {
    return await adminRequest<PlatformStudentInsights>("get_platform_admin_student_insights", access.accessToken, { p_student_id: studentId });
  } catch (error) {
    console.error("[platform-admin] student insights unavailable", error);
    return null;
  }
}

export async function loadPlatformAdultDetail(userId: string) {
  const access = await requirePlatformOwner();
  if (!access) return null;
  return { access, detail: await adminRequest<PlatformAdultDetail>("get_platform_admin_adult_detail", access.accessToken, { p_user_id: userId }) };
}

export async function loadPlatformSchools() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const schools = await adminRequest<PlatformSchoolSummary[]>(
    "get_platform_admin_school_summaries_pa2",
    access.accessToken,
  );
  return { access, schools };
}

export async function loadPlatformSchoolDetail(schoolId: string) {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const detail = await adminRequest<PlatformSchoolDetail>(
    "get_platform_admin_school_detail",
    access.accessToken,
    { p_school_id: schoolId },
  );
  return { access, detail };
}

export type PlatformSchoolLicence = {
  licenceId: string;
  academicYearId: string;
  academicYear: string;
  calendarYear: number;
  status: string;
  seatLimit: number;
  used: number;
  startDate: string;
  endDate: string;
  billingStatus: string;
  pricePerSeat: number | null;
  contractValue: number | null;
  notes: string | null;
};

/** Every licence a school holds, newest year first. Null when the licence-renewal database update is not applied yet. */
export async function loadPlatformSchoolLicences(schoolId: string): Promise<PlatformSchoolLicence[] | null> {
  const access = await requirePlatformOwner();
  if (!access) return null;
  try {
    return await adminRequest<PlatformSchoolLicence[]>("get_platform_admin_school_licences", access.accessToken, { p_school_id: schoolId });
  } catch (error) {
    console.error("[platform-admin] school licences unavailable", error);
    return null;
  }
}

export type PlatformSchoolClass = {
  classId: string;
  name: string;
  academicYear: number | null;
  students: number;
  parentLinked: number;
};

/** A school's classes that still have children in them. Null when the move-to-home database update is not applied yet. */
export async function loadPlatformSchoolClasses(schoolId: string): Promise<PlatformSchoolClass[] | null> {
  const access = await requirePlatformOwner();
  if (!access) return null;
  try {
    return await adminRequest<PlatformSchoolClass[]>("get_platform_admin_school_classes", access.accessToken, { p_school_id: schoolId });
  } catch (error) {
    console.error("[platform-admin] school classes unavailable", error);
    return null;
  }
}

export async function loadPlatformAudit() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const audit = await adminRequest<PlatformAuditEntry[]>(
    "get_platform_admin_audit",
    access.accessToken,
    { p_limit: 100 },
  );
  return { access, audit };
}

export async function loadPlatformIdentityCentre() {
  const access = await requirePlatformOwner();
  if (!access) return null;
  const snapshot = await adminRequest<PlatformIdentityCentre>(
    "get_platform_identity_centre",
    access.accessToken,
  );
  return { access, snapshot };
}

/** Thrown when the caller is not the platform owner, so routes can answer 403 rather than 400. */
export class PlatformOwnerAccessError extends Error {
  constructor() {
    super("Platform owner access required");
  }
}

export async function runPlatformOwnerCommand<T>(
  rpc: string,
  body: Record<string, unknown>,
) {
  const access = await requirePlatformOwner();
  if (!access) throw new PlatformOwnerAccessError();
  return adminRequest<T>(rpc, access.accessToken, body);
}
