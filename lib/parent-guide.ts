// The parent "How it works" guide: its 5 steps and every question and answer.
// Numbers come from the rules they describe, so the guide changes with them.
import { ASSESSMENT_THRESHOLDS as T } from "@/lib/assessment-rules";
import { REX_QUESTIONS } from "@/lib/rex";
import { WEEKLY_QUIZ_QUESTION_COUNT } from "@/lib/weekly-quiz-contract";
import { LESSON_XP, QUIZ_PASS_XP } from "@/lib/xp-rules";

const QUIZ_PASS = Math.ceil((WEEKLY_QUIZ_QUESTION_COUNT * T.weeklyQuizPassPercent) / 100);

export type AnswerVisual = "sign-in" | "pretest-scores" | "week" | "bands" | "streak" | "rewards" | "world" | "visible" | "password" | "paused" | "read-aloud"
  | "choose-level" | "alone" | "easy-hard" | "realm-starts" | "quiz-retry" | "posttest-opens" | "after-posttest" | "skip" | "this-week" | "realm-levels"
  | "xp" | "rex" | "requests" | "no-chat" | "friend-switches" | "link-child" | "school-manages" | "join-school";
/** a: shown above the picture. after: shown below it. find: extra words parents might search for. */
export type GuideQuestion = { q: string; a: readonly string[]; visual?: AnswerVisual; after?: readonly string[]; find?: string };
export type GuideSectionId = "start" | "levels" | "learning" | "progress" | "rewards" | "friends" | "school";
export type GuideSection = { id: GuideSectionId; title: string; hint: string; questions: readonly GuideQuestion[] };

export const GUIDE_PASS = { pretest: T.pretestPassPercent, gaps: T.pretestTargetedMinimumPercent, posttest: T.posttestPassPercent, quiz: QUIZ_PASS, quizTotal: WEEKLY_QUIZ_QUESTION_COUNT, quizPercent: T.weeklyQuizPassPercent };

export const GUIDE_STEPS: readonly { short: string; title: string; text: string }[] = [
  { short: "Set levels", title: "You set the levels", text: "Choose a starting level for each realm. Pick \"Not yet\" if your child isn't ready for it." },
  { short: "Pre-test", title: "They do a pre-test", text: "It finds the right place to start in each realm. Let your child do it on their own." },
  { short: "Path", title: "RELIQ sets their path", text: "Your child works on the content they need. If the level is too easy, the pre-test can move them up." },
  { short: "Learn", title: "They learn week by week", text: "Each week has 3 lessons, then a quiz. The last week ends with a post-test." },
  { short: "Move up", title: "They unlock a RELIQ and move up", text: `With ${T.posttestPassPercent}% or more in the post-test, they start the next level. There's no new pre-test. From Ground to Level 6, they also unlock a RELIQ card to collect.` },
];

export const GUIDE_SECTIONS: readonly GuideSection[] = [
  { id: "start", title: "Getting started", hint: "Sign-in, passwords and read-aloud", questions: [
    { q: "How does my child sign in?", a: [], visual: "sign-in", find: "login log in username password pin code student home", after: ["You'll find their username in Login & placement. A new child can't sign in until you confirm their starting levels."] },
    { q: "How do I change their password?", visual: "password", find: "pin code forgot forgotten reset login", a: ["Open your child's overview, choose Login & placement, then Change 4-digit password. They'll need the new one next time they sign in."] },
    { q: "Why is sign-in paused?", visual: "paused", find: "locked out login password wrong", a: ["After 10 wrong tries in 15 minutes, sign-in pauses for 15 minutes. Changing the password doesn't end the pause early."] },
    { q: "Can RELIQ read the questions aloud?", visual: "read-aloud", find: "audio sound voice reading", a: ["Many questions have a read-aloud button. Your child can also turn on Auto Read in their Profile, so lesson and quiz questions are read automatically. It's saved in the browser they're using."] },
  ] },
  { id: "levels", title: "Levels and pre-tests", hint: "Choosing a level and the pre-test", questions: [
    { q: "Which level should I choose?", visual: "choose-level", find: "start starting report grade year", a: ["Choose the level they're working at, which may not be their school year. Their teacher is the best person to ask. You can also use the calculator with their latest report.", "If you're unsure, choose the lower level. The pre-test can move them up, but never down."] },
    { q: "How does the pre-test work?", a: ["It has 20 questions, or 30 at Levels 7 and 8. Their score decides what happens next. Ground and Level 8 work differently (see below)."], visual: "pretest-scores", find: "pretest pre-test score pass move up weeks gaps whole level", after: ["At Ground, everyone starts at Week 1. The pre-test just records a starting score.", "Level 8 is the top level, so there's no next pre-test."] },
    { q: "Should I help with the pre-test?", visual: "alone", a: ["Please don't. RELIQ needs to see what they can do alone. They can use read-aloud."] },
    { q: "What if the level is too easy or too hard?", visual: "easy-hard", a: ["Too easy: the pre-test can move them up.", "Too hard: you can choose a lower level in Login & placement until their first lesson, quiz or post-test in that realm. After that, the level is locked."] },
    { q: "Why is a realm \"Not yet\"?", visual: "realm-starts", a: ["Some realms start at a higher level. Statistica starts at Level 1. Pattern Peaks and Chance Hollow start at Level 3.", "Each one opens when your child reaches its first level in a realm that starts lower."] },
  ] },
  { id: "learning", title: "Lessons and tests", hint: "Weeks, quizzes and post-tests", questions: [
    { q: "What happens each week?", a: [], visual: "week", find: "lessons quiz quizzes order pass", after: ["A RELIQ week is a set of lessons, not seven days, so your child can go at their own pace. A level has 6 to 12 weeks, depending on the realm."] },
    { q: "What if they don't pass a quiz?", visual: "quiz-retry", a: ["They can try again. Going back over the lessons first can help."] },
    { q: "When do they do the post-test?", visual: "posttest-opens", find: "posttest post-test", a: ["It opens once they've finished all the content they need. It has 20 questions, or 30 at Levels 7 and 8."] },
    { q: "What happens after the post-test?", visual: "after-posttest", a: [`With ${T.posttestPassPercent}% or more, they pass and start the next level at Week 1. There's no new pre-test. From Ground to Level 6, they also unlock a RELIQ card.`, "If they score lower, every week of the level opens. They can practise anything, in any order, and try again whenever they're ready. RELIQ suggests the weeks to practise, but they don't have to."] },
    { q: "Can I skip a week?", visual: "skip", a: ["If you manage your child's learning at home, you can skip their current week, but not the last week of a level. You get 4 skips per realm at each level, and a skip can't be undone.", "The skipped week counts as done, and your child moves to the next week they need. They can still go back to it, but it earns no XP or Chrono Crystals."] },
  ] },
  { id: "progress", title: "Progress", hint: "Scores, results and streaks", questions: [
    { q: "What does \"This week\" count?", visual: "this-week", a: ["It runs from Monday to today. Minutes only count while your child is active in RELIQ. The average score covers lessons and quizzes, not tests."] },
    { q: "What do \"Going well\" and \"Needs practice\" mean?", a: ["They show how your child's latest work is going. We average up to 3 of their latest lesson and quiz scores at their current level in that realm."], visual: "bands", find: "getting there score percent" },
    { q: "Why are their levels different?", visual: "realm-levels", a: ["Each realm has its own level. A child might be at Level 2 in number and Level 3 in measurement."] },
    { q: "How do streaks work?", a: ["A day counts when they finish a new lesson or pass a weekly quiz for the first time. Weekends don't break a streak."], visual: "streak", after: ["Every 5th day in a streak earns a shield, and they can hold 2. A shield covers a weekday they miss."] },
  ] },
  { id: "rewards", title: "Games and rewards", hint: "XP, gems, their world and Rex", questions: [
    { q: "How do they earn XP?", visual: "xp", a: [`They earn ${LESSON_XP} XP the first time they finish a lesson and ${QUIZ_PASS_XP} XP the first time they pass a weekly quiz. They can earn more from things like streaks and daily quests.`, "They can spend XP on things for their world."] },
    { q: "What are gems, RELIQS and Chrono Crystals?", a: [], visual: "rewards", find: "cards chronorok collect character milestones learning days rewards", after: ["At 100 Chrono Crystals in a year, they awaken their school year's Chronorok card."] },
    { q: "What is their world for?", a: ["It's where they build, explore and use what they earn.", "It also tells a story. The Fog of Forgetfulness has scattered the RELIQS and dimmed the Tower of Knowledge. As your child learns, they clear the fog, relight the tower floor by floor and wake the RELIQS."], visual: "world", find: "game town treehouse screen time story tower knowledge fog", after: ["RELIQ doesn't limit play time, so you may want to set your own limit."] },
    { q: "What does Rex do?", visual: "rex", a: [`Rex the maths T-rex only comes when you or their school sends him. It takes ${REX_QUESTIONS} correct answers to tame him, and then he goes home. He also goes home when your child finishes a lesson, or when you choose Call Rex home.`] },
  ] },
  { id: "friends", title: "Friends and safety", hint: "Requests, visits and battles", questions: [
    { q: "How do children become friends?", visual: "requests", find: "add stranger safe code approve", a: ["At home, someone needs your child's friend code to send a request. Your child then accepts or declines it. You don't approve requests.", "Ask them to share their code only with people you both know."] },
    { q: "Can they chat?", visual: "no-chat", find: "message talk", a: ["No. There's no chat with friends, in battles or on world visits."] },
    { q: "What can other children see?", a: ["As soon as a friend request is sent, both children can see each other's first name and outfit, even before it's accepted. Once they're friends:"], visual: "visible", find: "private privacy safe surname username level results online world stranger", after: ["Only type their first name in the first name box, because other children can see it."] },
    { q: "How do I turn friends off?", visual: "friend-switches", find: "stop block disable battles visits", a: ["In Friends on your overview, turn off Friends and visits and Friend battles. This stops new requests, visits and battle challenges. It doesn't remove existing friends, end open battles or cancel requests that were already sent, so check their Friends list too."] },
  ] },
  { id: "school", title: "Home and school", hint: "Using RELIQ at school too", questions: [
    { q: "My child uses RELIQ at school. What do I do?", visual: "link-child", find: "link explorer code teacher", a: ["Choose Link a child, then enter their Explorer Code and 4-digit password. Please don't add them again, or they'll have two accounts."] },
    { q: "What does the school manage?", visual: "school-manages", a: ["If the school manages your child's account, it looks after their password, levels, tests and skipped weeks.", "You can still see their progress, send Rex, and change the friend and battle settings."] },
    { q: "What if my child joins a RELIQ school?", visual: "join-school", a: ["Give the school their Explorer Code and ask it to link their existing account. Their progress and rewards stay with them, and the school takes over managing it."] },
  ] },
];
