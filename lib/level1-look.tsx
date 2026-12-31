"use client";

import { createContext, useContext, type ReactNode } from "react";

/** True inside a Level 1 or Level 2 lesson, so shared cards can show the new look without touching other levels. */
export const Level1LookContext = createContext(false);
export const useLevel1Look = () => useContext(Level1LookContext);

/**
 * The level of the lesson or weekly quiz on screen, so a card shared by several levels can turn on
 * one level's hands-on version. Pre-tests and post-tests never set it, so they stay exactly as they are.
 */
export const LessonLevelContext = createContext<number | null>(null);
export const useLessonLevel = () => useContext(LessonLevelContext);

/**
 * Level 1 cards report the child's pick ("5 cubes", "Spoon") to the wrong-answer sheet and the quiz
 * review. Other levels that share the card report what they always did, so their screens stay as they are.
 */
export const useLevel1Pick = () => {
  const level1 = useLessonLevel() === 1;
  return (answer: string) => (level1 ? answer : undefined);
};

/** Levels 1 and 2 share the hands-on versions of the measuring, ordering and data tasks. */
export const useEarlyHandsOn = () => {
  const level = useLessonLevel();
  return level === 1 || level === 2;
};

/** A lesson id such as "y1-measurement-w2-l1" names its level; Ground ("y0-") and other ids give null. */
export function lessonLevelFromId(lessonId: string | undefined): number | null {
  const level = Number(/^y(\d+)-/.exec(lessonId ?? "")?.[1]);
  return level > 0 ? level : null;
}

/** Turns the new look on for one quiz question area, in Levels 1 and 2, and every Level 3 realm. */
export function NewLookScope({ level, realm, children }: { level: number; realm: string; children: ReactNode }) {
  return <LessonLevelContext.Provider value={level > 0 ? level : null}><LookScope level={level} realm={realm}>{children}</LookScope></LessonLevelContext.Provider>;
}

function LookScope({ level, realm, children }: { level: number; realm: string; children: ReactNode }) {
  if (level >= 3 && level <= 6 && realm === "chance") return <div data-chance-level={String(level)}>{children}</div>;
  if (level >= 3 && level <= 6 && realm === "pattern") return <div data-pattern-level={String(level)}>{children}</div>;
  if (level >= 3 && level <= 6 && (realm === "space" || realm === "measurement")) return <div data-l3-look={realm === "space" ? "space-quiz" : realm}>{children}</div>;
  if (level >= 3 && level <= 6 && realm === "statistics") return <Level1LookContext.Provider value><div data-level1-look="statistics" data-statistica-level={String(level)}>{children}</div></Level1LookContext.Provider>;
  if (level !== 1 && level !== 2) return <>{children}</>;
  const look = realm === "measurement" ? "measurement" : realm === "space" ? "space" : realm === "statistics" ? "statistics" : "number";
  return (
    <Level1LookContext.Provider value>
      <div data-level1-look={look} data-number-nexus-level={look === "number" && level === 2 ? "2" : undefined}>{children}</div>
    </Level1LookContext.Provider>
  );
}
