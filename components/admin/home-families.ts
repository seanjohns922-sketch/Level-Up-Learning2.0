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
  const root = new Map<string, string>();
  const find = (key: string): string => {
    const parent = root.get(key) ?? key;
    if (parent === key) return key;
    const top = find(parent);
    root.set(key, top);
    return top;
  };
  const union = (a: string, b: string) => {
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) root.set(rb, ra);
  };

  const linked: Array<{ student: HomeStudent; keys: string[] }> = [];
  const unlinked: HomeStudent[] = [];
  for (const student of students) {
    const keys = student.parents.map((parent, index) => parentKey(student, parent, index));
    if (keys.length === 0) {
      unlinked.push(student);
      continue;
    }
    keys.forEach((key) => root.set(key, root.get(key) ?? key));
    keys.slice(1).forEach((key) => union(keys[0], key));
    linked.push({ student, keys });
  }

  const families = new Map<string, { parents: Map<string, HomeParent>; children: HomeStudent[] }>();
  for (const { student, keys } of linked) {
    const familyKey = find(keys[0]);
    const family = families.get(familyKey) ?? { parents: new Map<string, HomeParent>(), children: [] as HomeStudent[] };
    student.parents.forEach((parent, index) => {
      if (!family.parents.has(keys[index])) family.parents.set(keys[index], parent);
    });
    family.children.push(student);
    families.set(familyKey, family);
  }

  const summaries: HomeFamily[] = [...families.entries()].map(([key, family]) => {
    const starts = family.children.map((child) => child.homeStartedAt).filter((value): value is string => Boolean(value));
    const ends = family.children.map((child) => child.homeEndsAt).filter((value): value is string => Boolean(value));
    const active = family.children.map((child) => child.lastActiveAt).filter((value): value is string => Boolean(value));
    return {
      key,
      parents: [...family.parents.values()],
      children: family.children,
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
