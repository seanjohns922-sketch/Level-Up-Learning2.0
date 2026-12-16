/** "an apple", "a dog": the indefinite article for an object label in Level 3 Measurelands prompts. */
export function withArticle(label: string): string {
  return `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label}`;
}

/** "An apple", "A dog": the same, at the start of a sentence. */
export function withCapitalArticle(label: string): string {
  const phrase = withArticle(label);
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}
