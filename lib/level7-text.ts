/**
 * "a" or "an" for the word or number that follows, by its spoken sound:
 * an 8 cm box, an 11-sided polygon, an $80 fee, an 18 000 m race, an octagon;
 * a 110 m track, a 1 : 4 mix, a unit square.
 */
export function indefiniteArticle(next: string): "a" | "an" {
  const digits = next.replace(/^\$/, "").match(/^\d[\d ,]*/)?.[0].replace(/[ ,]/g, "");
  if (digits) {
    // Numbers are said by their leading group of up to three digits: 8, 80, 800, 11 000 and 18 000 take "an".
    const lead = digits.slice(0, digits.length % 3 || 3);
    return lead.startsWith("8") || lead === "11" || lead === "18" ? "an" : "a";
  }
  return /^[aeiou]/i.test(next) && !/^(?:uni|use|usu|one\b)/i.test(next) ? "an" : "a";
}

/** The phrase with its indefinite article: withArticle("8 cm box") → "an 8 cm box"; capital starts a sentence. */
export function withArticle(phrase: string, capital = false) {
  const article = indefiniteArticle(phrase);
  return `${capital ? article[0].toUpperCase() + article.slice(1) : article} ${phrase}`;
}

/** Negative numbers with a true minus sign: "-4 °C" → "−4 °C", "(-3)" → "(−3)", "-$15" → "−$15". Hyphens between words or digits stay. */
export function withMinusSigns(text: string) {
  return text.replace(/(^|[\s(,:[])-(?=\$?\d)/g, "$1−");
}

/** Text a child reads on a Level 7 task (lesson id "y7-…") takes true minus signs; every other level's text is left as it is. */
export function level7Shown(lessonId: unknown, text: string) {
  return typeof lessonId === "string" && lessonId.startsWith("y7-") ? withMinusSigns(text) : text;
}
