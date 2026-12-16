// 12-hour and 24-hour time notation. Times are minutes from midnight (0-1439).

export const MIDDAY = 12 * 60;

export function fmt24(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** "8:30 pm". */
export function fmt12(min: number): string {
  return `${clockFace(min)} ${min < MIDDAY ? "am" : "pm"}`;
}

/** The 12-hour clock reading without am or pm: "8:30". */
export function clockFace(min: number): string {
  const h24 = Math.floor(min / 60);
  return `${h24 % 12 === 0 ? 12 : h24 % 12}:${String(min % 60).padStart(2, "0")}`;
}

const TYPED_NUMBER = /^\s*(\d{1,2})\s*$/;

function typedNumber(text: string): number | null {
  const match = TYPED_NUMBER.exec(text);
  return match ? Number(match[1]) : null;
}

/** A typed 24-hour time is right when its hours and minutes are the target's ("08" or "8", "05" or "5"). */
export function typed24Matches(hours: string, minutes: string, target: number): boolean {
  return typedNumber(hours) === Math.floor(target / 60) && typedNumber(minutes) === target % 60;
}

/** A typed 12-hour time is right when the clock reading and am/pm are both the target's. */
export function typed12Matches(hours: string, minutes: string, period: "am" | "pm" | null, target: number): boolean {
  const h24 = Math.floor(target / 60);
  return (
    period === (target < MIDDAY ? "am" : "pm") &&
    typedNumber(hours) === (h24 % 12 === 0 ? 12 : h24 % 12) &&
    typedNumber(minutes) === target % 60
  );
}
