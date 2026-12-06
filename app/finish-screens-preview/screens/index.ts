import LandingScreen from "./LandingScreen";
import LessonScreen from "./LessonScreen";
import QuizScreen from "./QuizScreen";
import { PosttestScreen, PretestScreen } from "./AssessmentScreen";
import { BattleScreen, BrainBreakScreen, ChronorokScreen } from "./GameScreens";
import { RewardScreen } from "./RewardScreens";
import { DiagnosticScreen, ExtensionScreen } from "./ExtensionScreens";
import ReliqCardScreen from "./ReliqCardScreen";
import type { PreviewScreen } from "./types";

export type { PreviewOptions } from "./types";

export const SCREENS: PreviewScreen[] = [
  { id: "reliq-card", label: "RELIQ card (pre-test)", Render: ReliqCardScreen },
  { id: "landing", label: "Where Continue lands", Render: LandingScreen },
  { id: "lesson", label: "Lesson end", Render: LessonScreen },
  { id: "quiz", label: "Weekly quiz end", Render: QuizScreen },
  { id: "pretest", label: "Pre-test results", Render: PretestScreen },
  { id: "posttest", label: "Post-test results", Render: PosttestScreen },
  { id: "chronorok", label: "Chronorok game result", Render: ChronorokScreen },
  { id: "battle", label: "Battle result", Render: BattleScreen },
  { id: "brainbreak", label: "Brain break victory", Render: BrainBreakScreen },
  { id: "reward", label: "Streak / week-cleared pop-up", Render: RewardScreen },
  { id: "extension", label: "Levels 7–8 test end", Render: ExtensionScreen },
  { id: "diagnostic", label: "Diagnostic complete", Render: DiagnosticScreen },
];
