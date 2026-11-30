// PlacementManager's existing rule: highest catalog level wins; equal levels
// retain the first row. Do not replace this with current-row or recency rules.
export function indexPlacementProgress<T extends { student_id: string; year: string }>(
  progressByRealm: Record<string, T[]>,
  yearOrder: readonly string[],
): Map<string, Map<string, T>> {
  const index = new Map<string, Map<string, T>>();
  for (const [realm, rows] of Object.entries(progressByRealm)) {
    const students = new Map<string, T>();
    for (const row of rows) {
      const previous = students.get(row.student_id);
      if (!previous || yearOrder.indexOf(row.year) > yearOrder.indexOf(previous.year)) {
        students.set(row.student_id, row);
      }
    }
    index.set(realm, students);
  }
  return index;
}
