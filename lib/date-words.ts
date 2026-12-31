/** "1st", "2nd", "13th", "22nd": a day of the month as children read it. */
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** A tapped calendar date in words, for the wrong-answer sheet and the quiz review: "The 13th". */
export const theDate = (n: number) => `The ${ordinal(n)}`;
