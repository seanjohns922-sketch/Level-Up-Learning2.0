import type { HomeFamilyInsight } from "./home-insights";

/**
 * A ready-written reminder for a home family that has gone cold. It opens in the admin's own mail app
 * (a mailto: link), so nothing is ever sent without the admin reading it and pressing send.
 */

const SIGN_IN = "https://reliq.au";

/** "Max", "Max and Isla", "Max, Isla and Noah". */
export function namesList(names: ReadonlyArray<string>) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const firstName = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] || null;

export type ReminderEmail = { to: string[]; subject: string; body: string };

/** The reminder for one family, or null when it is not cold or has no email address to write to. */
export function reminderEmail(family: HomeFamilyInsight): ReminderEmail | null {
  const to = family.parents.map((parent) => parent.email).filter((email): email is string => Boolean(email));
  if (!family.needsAttention || to.length === 0) return null;

  const greeting = `Hi ${firstName(family.parents[0]?.name) ?? "there"},`;
  const kids = namesList(family.children.map((child) => firstName(child.name) ?? "your child"));
  const plural = family.children.length > 1;
  const signOff = "If anything got in the way, just reply to this email and I'll help.\n\nSean\nRELIQ";

  const [subject, message] = family.children.length === 0
    ? ["Getting started with RELIQ",
      `Thanks for joining RELIQ. It looks like you haven't added your child yet. It only takes a minute: sign in at ${SIGN_IN} and add them from your overview.`]
    : family.status === "not_started"
      ? family.children.some((child) => child.levelsPending)
        ? [`${kids} ${plural ? "are" : "is"} nearly ready for RELIQ`,
          `${kids} ${plural ? "are" : "is"} nearly ready to start. The last step is confirming their starting levels: sign in at ${SIGN_IN} and you'll see it on your overview.`]
        : [`A first RELIQ lesson is waiting for ${kids}`,
          `${kids} ${plural ? "are" : "is"} all set up on RELIQ but ${plural ? "haven't" : "hasn't"} started a first lesson yet. A short lesson a few times a week is all it takes, and the first one is ready whenever they are.`]
      : [`We've missed ${kids} on RELIQ`,
        `It's been ${family.daysQuiet ?? "a few"} days since ${kids} last visited RELIQ. A short lesson a few times a week keeps their streak and progress going, and the next lesson is ready to go at ${SIGN_IN}.`];

  return { to, subject, body: `${greeting}\n\n${message}\n\n${signOff}` };
}

/** The reminder as a mailto: link for the admin's own mail app. */
export function reminderMailto(email: ReminderEmail) {
  const query = `subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`;
  return `mailto:${email.to.map(encodeURIComponent).join(",")}?${query}`;
}
