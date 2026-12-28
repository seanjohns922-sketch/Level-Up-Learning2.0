// Written number names for Level 1 Number Nexus cards (0–999), in Australian
// form: "twenty-seven", "one hundred and five".

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
] as const;

const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"] as const;

export function numberWord(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999) throw new RangeError(`No Level 1 number word for ${n}`);
  if (n < 20) return ONES[n];
  if (n < 100) return n % 10 === 0 ? TENS[n / 10] : `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}`;
  const hundreds = `${ONES[Math.floor(n / 100)]} hundred`;
  return n % 100 === 0 ? hundreds : `${hundreds} and ${numberWord(n % 100)}`;
}

/** "8 tens and 1 one", not "8 tens and 1 ones". */
export function tensAndOnes(tens: number, ones: number): string {
  return `${tens} ${tens === 1 ? "ten" : "tens"} and ${ones} ${ones === 1 ? "one" : "ones"}`;
}

/** One of a plural label: "baskets" -> "basket", "boxes" -> "box". */
export function singularNoun(plural: string): string {
  return plural.endsWith("xes") ? plural.slice(0, -2) : plural.replace(/s$/, "");
}
