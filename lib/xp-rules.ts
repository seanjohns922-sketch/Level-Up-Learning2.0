/** The XP rules students see everywhere. The server sets the amounts itself
 *  (see the XP rules migration); these constants only describe them on screen.
 *    Lesson     40 XP the first time it is finished
 *    Weekly quiz 60 XP when it is passed (80%+), the first time it is passed
 *    Brain break up to 10 XP each
 *    Taming Rex  50 XP (lib/rex.ts), up to 8 times a day */
export const LESSON_XP = 40;
export const QUIZ_PASS_XP = 60;
/** Most XP one brain break pays (the server caps it too). */
export const BRAIN_BREAK_XP_CAP = 10;
