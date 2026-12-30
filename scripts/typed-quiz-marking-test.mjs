// Weekly-quiz typed marking (audit N6-01): numbers compare as numbers, so a missing decimal point or minus
// sign is wrong, while harmless differences (spaces, "+", ".0", thousands commas, −/–/- for minus) are not.
// Text answers keep their tolerant matching. Also checks the session quiz marks typed questions this way.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { typedQuizAnswerCorrect } from "../lib/typed-answers.ts";

let checks = 0;
const mark = (typed, correct, expected, accepted = [], options) => {
  assert.equal(typedQuizAnswerCorrect(typed, correct, accepted, options), expected, `${JSON.stringify(typed)} for ${JSON.stringify(correct)} should be ${expected ? "right" : "wrong"}`);
  checks++;
};

// Level 6 Week 1: 7.82 − 3.47 = 4.35. A missing decimal point is wrong.
for (const typed of ["4.35", " 4.35 ", "4.350", "+4.35", "4 .35"]) mark(typed, "4.35", true);
for (const typed of ["435", "43.5", "0.435", "4,35", "4.36"]) mark(typed, "4.35", false);
mark("0.5", "0.5", true); mark(".5", "0.5", true); mark("5", "0.5", false); mark("05", "0.5", false);
mark("4.5", "4.50", true); mark("4.50", "4.5", true); mark("7", "7.0", true); mark("7.0", "7", true);
// Level 6 Week 10: the integer 7 less than 3 is −4. A missing minus is wrong; every minus sign is right.
for (const typed of ["-4", "−4", "–4", " -4 ", "- 4", "−4.0"]) mark(typed, "-4", true);
for (const typed of ["-4", "−4", "–4"]) mark(typed, "−4", true);
for (const typed of ["4", "+4", "44", "-40"]) mark(typed, "-4", false);
mark("-4", "4", false); mark("−4", "4", false);
// Spaces, a leading "+" and thousands commas are harmless.
for (const typed of ["2400", "2,400", "2 400", " 2400", "+2400", "+ 2400"]) mark(typed, "2400", true);
mark("2400", "2,400", true); mark("24000", "2,400", false); mark("240", "2400", false);
// Number words still pass for whole numbers ("four", "minus four").
mark("four", "4", true); mark("Forty two", "42", true); mark("minus four", "-4", true); mark("four", "-4", false);
// "Write 2.35 to thousandths" (decimalPlaces: 3) wants exactly three places.
const places = { decimalPlaces: 3 };
mark("2.350", "2.350", true, [], places); mark("2.35", "2.350", false, [], places); mark("2.3500", "2.350", false, [], places); mark("2350", "2.350", false, [], places);
// Answers written with units or symbols keep the point and the sign.
mark("$4.35", "$4.35", true); mark("4.35", "$4.35", true); mark("435", "$4.35", false);
mark("-4°C", "−4°C", true); mark("−4 °c", "-4°C", true); mark("4°C", "−4°C", false);
// Fractions keep the fraction bar: 3/4 is not 34, and only the written fraction (or an accepted one) passes.
mark("3/4", "3/4", true); mark("3 / 4", "3/4", true); mark("34", "3/4", false); mark("6/8", "3/4", false); mark("6/8", "3/4", true, ["6/8"]);
mark("-3/4", "−3/4", true); mark("3/4", "−3/4", false);
// A minus counts however it is spaced: in a subtraction ("7 - 3" is not "7 + 3") and in a coordinate.
mark("7-3=4", "7 − 3 = 4", true); mark("7 - 3 = 4", "7-3=4", true); mark("7 + 3 = 4", "7 - 3 = 4", false);
mark("(3, -2)", "(3, −2)", true); mark("3 -2", "(3, −2)", true); mark("3, 2", "(3, −2)", false);
// Clock times keep their separators loose ("7:45", "7.45", "745").
for (const typed of ["7:45", "7.45", "745", "7 45"]) mark(typed, "7:45", true); mark("7:54", "7:45", false);
// Text answers are unchanged: case, spaces and punctuation do not matter.
for (const [typed, correct] of [["Rhombus", "rhombus"], ["  right angle ", "right angle"], ["rightangle", "right angle"], ["twenty-one", "twenty one"], ["Yes!", "yes"], ["isosceles.", "Isosceles"]]) mark(typed, correct, true);
for (const [typed, correct] of [["square", "rhombus"], ["no", "yes"], ["", "yes"], ["   ", "yes"]]) mark(typed, correct, false);
// Level 5 fractions marked on their written form (exactText): "11/2" is not "1 1/2"; numbers still compare as numbers.
const written = { exactText: true };
for (const typed of ["1 1/2", " 1  1/2 ", "1 1 / 2"]) mark(typed, "1 1/2", true, [], written);
for (const typed of ["11/2", "3/2", "1.5", "112"]) mark(typed, "1 1/2", false, [], written);
mark("34", "3/4", false, [], written); mark("3.250", "3.25", true, [], written); mark("$3.25", "3.25", true, [], written); mark("325", "3.25", false, [], written);
mark("−4", "-4", true, [], written); mark("4", "-4", false, [], written);
// Accepted alternatives are marked the same way.
mark("0.25", "1/4", true, ["0.25"]); mark("025", "1/4", false, ["0.25"]); mark("25", "1/4", false, ["0.25"]);

// The session quiz marks every typed question with this function, and its number box keeps every minus sign.
const session = readFileSync(new URL("../app/session/page.tsx", import.meta.url), "utf8");
assert.match(session, /import \{[^}]*\btypedQuizAnswerCorrect\b[^}]*\} from "@\/lib\/typed-answers"/, "session page imports typedQuizAnswerCorrect");
assert.match(session, /q\.kind === "typed"\) \{\s*return typedQuizAnswerCorrect\(/, "session quiz marks typed questions with typedQuizAnswerCorrect");
assert.doesNotMatch(session, /\.replace\(\/\[\^a-z0-9\]\/g, ""\)/, "session page no longer strips the point and minus before marking");
assert.match(session, /e\.target\.value\.replace\(\/\[\^\\d\.,\\-−–\+\]\/g, ""\)/, "session number box keeps −, – and + as typed");
checks += 4;

console.log(`typed quiz marking: ${checks} checks passed`);
