/** The Measurelands characters who can speak an intro. */
const INTRO_SPEAKERS = new Set(["Meazurex", "Professor Gauge"]);

/** An intro header names whoever its badge says is speaking; any other badge is a Meazurex intro. */
export function introSpeaker(badgeLabel?: string) {
  return badgeLabel && INTRO_SPEAKERS.has(badgeLabel) ? badgeLabel : "Meazurex";
}
