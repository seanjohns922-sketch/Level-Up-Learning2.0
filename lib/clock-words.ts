// Times (minutes since midnight) and durations in the words the Measurelands cards show: "9:55 am", "1 h 30 min".

export function fmtTime(min: number): string {
  const h24 = Math.floor(min / 60) % 24;
  const m = ((min % 60) + 60) % 60;
  const ap = h24 < 12 ? "am" : "pm";
  let h = h24 % 12;
  if (h === 0) h = 12;
  return `${h}:${String(m).padStart(2, "0")} ${ap}`;
}

export function fmtHourShort(min: number): string {
  const h24 = Math.floor(min / 60) % 24;
  const ap = h24 < 12 ? "am" : "pm";
  let h = h24 % 12;
  if (h === 0) h = 12;
  return `${h}${ap}`;
}

export function fmtDur(min: number): string {
  const d = Math.abs(min);
  const h = Math.floor(d / 60);
  const m = d % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

/** A 24-hour time, as a timetable shows it: "09:25". */
export function fmt24(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
