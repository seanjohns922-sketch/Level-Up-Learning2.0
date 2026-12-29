/** The items in a fair random order (Fisher-Yates): every arrangement is equally likely, so a correct
 * choice is no likelier to sit first or last. `.sort(() => Math.random() - 0.5)` is not fair. */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}
