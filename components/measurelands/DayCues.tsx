import { WEEK_DAYS } from "@/lib/measurelands-ground-scenes";

/**
 * Where a day sits in the week: seven dots on the day's colour, with that day's dot lit and larger.
 * index -1 draws the bare trail, for questions where a lit dot would give the answer away.
 */
export function DayDots({ index, size = 8 }: { index: number; size?: number }) {
  return <span className="flex items-center gap-1" aria-hidden="true" data-day-trail={index < 0 ? "bare" : index}>
    {WEEK_DAYS.map((day, i) => {
      const lit = i === index;
      const dot = lit ? Math.round(size * 1.5) : size;
      return <span key={day.name} className="rounded-full" style={{ width: dot, height: dot, background: lit ? "#ffffff" : "rgba(0,0,0,0.28)", boxShadow: lit ? "0 0 0 2px rgba(0,0,0,0.35)" : "none" }} />;
    })}
  </span>;
}

/** A day's colour band: its name on the day's colour, with the week trail underneath. */
export function DayBand({ dayIndex, label, trail }: { dayIndex: number; label: string; trail: boolean }) {
  const day = WEEK_DAYS[dayIndex] ?? WEEK_DAYS[0];
  return <div className="flex min-h-[64px] flex-col items-center justify-center gap-2 rounded-2xl px-3 py-2" style={{ background: day.colour, color: day.ink }} data-day-band={day.name}>
    <span className="max-w-full truncate text-xl font-black leading-none">{label}</span>
    <DayDots index={trail ? dayIndex : -1} size={9} />
  </div>;
}
