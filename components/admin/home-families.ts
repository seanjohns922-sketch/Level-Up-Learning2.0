import { groupByParents } from "@/lib/admin/home-insights";
import type { PlatformHomeUsersSnapshot } from "@/lib/platform-admin-server";

export type HomeStudent = PlatformHomeUsersSnapshot["students"][number];
export type HomeParent = HomeStudent["parents"][number];

/** One household: every parent account linked to any of these children, and the children. */
export type HomeFamily = {
  key: string;
  parents: HomeParent[];
  children: HomeStudent[];
  homeSince: string | null;
  accessEnds: string | null;
  lastActiveAt: string | null;
};

const time = (value: string | null) => (value ? Date.parse(value) || 0 : 0);

function parentKey(student: HomeStudent, parent: HomeParent, index: number) {
  // A link whose profile could not be read has no user id; keep it on its own.
  return parent.parentUserId ?? `unknown:${student.studentId}:${index}`;
}

/**
 * Groups home-access children into households. Parents who share a child are
 * one family, so two parents of the same child are never counted twice.
 * Children without a linked parent are returned separately.
 */
export function groupHomeFamilies(students: ReadonlyArray<HomeStudent>) {
  const { groups, unlinked } = groupByParents(students, (student) => student.parents.map((parent, index) => parentKey(student, parent, index)));

  const summaries: HomeFamily[] = groups.map(({ key, items }) => {
    const parents = new Map<string, HomeParent>();
    for (const student of items) {
      student.parents.forEach((parent, index) => {
        const id = parentKey(student, parent, index);
        if (!parents.has(id)) parents.set(id, parent);
      });
    }
    const starts = items.map((child) => child.homeStartedAt).filter((value): value is string => Boolean(value));
    const ends = items.map((child) => child.homeEndsAt).filter((value): value is string => Boolean(value));
    const active = items.map((child) => child.lastActiveAt).filter((value): value is string => Boolean(value));
    return {
      key,
      parents: [...parents.values()],
      children: items,
      homeSince: starts.sort((a, b) => time(a) - time(b))[0] ?? null,
      accessEnds: ends.sort((a, b) => time(a) - time(b))[0] ?? null,
      lastActiveAt: active.sort((a, b) => time(b) - time(a))[0] ?? null,
    };
  });

  // Newest households first, so recent sign-ups are at the top.
  summaries.sort((a, b) => time(b.homeSince) - time(a.homeSince));
  return { families: summaries, unlinked };
}

/** Children with home access, counted by the billing status on their access record. */
export function countByBillingStatus(students: ReadonlyArray<HomeStudent>) {
  const counts = new Map<string, number>();
  for (const student of students) {
    const status = student.billingStatus ?? "unknown";
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return counts;
}
