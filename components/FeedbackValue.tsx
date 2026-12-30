"use client";
import { MathFormattedText } from "@/components/FractionText";

/** Feedback values read like the question: true minus signs and stacked fractions. */
/** `asEntered`: the child's own answer, shown exactly as typed (no "= 1111" after "9999/9", L5N-13). */
/** `groupFrom`: the smallest value written with thousands commas; Level 8 passes 1000 when its working writes "8,200". */
export default function FeedbackValue({ value, unit, labels, asEntered = false, groupFrom = 10000 }: { value: unknown; unit?: string; labels?: string[]; asEntered?: boolean; groupFrom?: number }) {
  let text = String(value ?? "").trim();
  // Two-box times and durations read as a time, not a list: "17, 0" → "17:00", "12, 15" → "12 min 15 s".
  const pair = labels?.length === 2 ? text.match(/^(\d+),\s*(\d+)$/) : null;
  if (pair && labels) {
    const [a, b] = [Number(pair[1]), Number(pair[2])];
    if (/24-hour/i.test(labels[0])) text = `${String(a).padStart(2, "0")}:${String(b).padStart(2, "0")}`;
    else if (/^hours?$/i.test(labels[0]) && /^minutes?$/i.test(labels[1])) text = [a ? `${a} h` : "", b ? `${b} min` : ""].filter(Boolean).join(" ") || "0 min";
    else if (/^minutes?$/i.test(labels[0]) && /^seconds?$/i.test(labels[1])) text = [a ? `${a} min` : "", b ? `${b} s` : ""].filter(Boolean).join(" ") || "0 s";
  }
  const number = /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
  if (number !== null && unit === "$") {
    const abs = Math.abs(number).toLocaleString("en-AU", { minimumFractionDigits: Number.isInteger(number) ? 0 : 2, maximumFractionDigits: 2 });
    text = `${number < 0 ? "-" : ""}$${abs}`;
  } else if (number !== null) {
    // Large values are grouped as in the working ("800,000"), and a unit never wraps away from its number.
    const shown = !asEntered && Math.abs(number) >= groupFrom ? number.toLocaleString("en-AU", { maximumFractionDigits: 10 }) : text;
    // Yen is written before the amount, as dollars are: ¥76,125.
    text = !unit ? shown : unit === "¥" ? shown.replace(/^(-?)/, "$1¥") : unit === "%" || unit === "°" || unit === "°C" || unit === "°F" ? `${shown}${unit}` : `${shown}\u00a0${unit}`;
  }
  // An improper fraction also shows its mixed number, so it matches working that ends "= −4 11/12".
  const improper = text.match(/^(-?)(\d+)\/(\d+)$/);
  if (!asEntered && improper && Number(improper[2]) > Number(improper[3])) {
    const [n, d] = [Number(improper[2]), Number(improper[3])];
    text = `${text} = ${improper[1]}${Math.floor(n / d)}${n % d ? ` ${n % d}/${d}` : ""}`;
  }
  text = text.replace(/(^|[\s(,=])-(?=[\d$])/g, "$1−");
  // Expression answers read as maths: "48 * 3" → "48 × 3", "n^2" → "n²".
  if (/[*^]/.test(text)) text = text.replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\s*\*\s*/g, " × ");
  return <MathFormattedText text={text} compactFractions />;
}
