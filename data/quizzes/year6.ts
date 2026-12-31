import type {
  BestBuyCardVisualData,
  BalanceEquationCardVisualData,
  BracketEquationCardVisualData,
  CartesianGridVisualData,
  CheckBySubstitutionCardVisualData,
  ExpressionFlowVisualData,
  FractionContextVisualData,
  FractionNumberLineVisualData,
  PatternSequenceStripVisualData,
  ReversePatternCardVisualData,
  TermPredictorCardVisualData,
  IntegerContextVisualData,
  IntegerNumberLineVisualData,
} from "@/data/activities/year2/lessonEngine";
import { balanceChoices } from "@/lib/choice-order";

export type Year6WeeklyQuizAnswerType = "numeric" | "multipleChoice" | "ordering" | "typedShort";

export type Year6WeeklyQuizVisual =
  | {
      kind: "numberLine";
      numberLine: IntegerNumberLineVisualData;
    }
  | {
      kind: "fractionNumberLine";
      fractionNumberLine: FractionNumberLineVisualData;
    }
  | {
      kind: "fractionContext";
      fractionContext: FractionContextVisualData;
    }
  | {
      kind: "equivalentFractionYesNo";
      left: {
        numerator: number;
        denominator: number;
      };
      right: {
        numerator: number;
        denominator: number;
      };
    }
  | {
      kind: "integerContext";
      contextVisual: IntegerContextVisualData;
    }
  | {
      kind: "bestBuyCardComparison";
      bestBuy: BestBuyCardVisualData;
    }
  | {
      kind: "patternSequenceStrip";
      patternSequence: PatternSequenceStripVisualData;
    }
  | {
      kind: "termPredictorCard";
      termPredictor: TermPredictorCardVisualData;
    }
  | {
      kind: "reversePatternCard";
      reversePattern: ReversePatternCardVisualData;
    }
  | {
      kind: "expressionFlow";
      expressionFlow: ExpressionFlowVisualData;
    }
  | {
      kind: "balanceEquationCard";
      balanceEquation: BalanceEquationCardVisualData;
    }
  | {
      kind: "bracketEquationCard";
      bracketEquation: BracketEquationCardVisualData;
    }
  | {
      kind: "checkSubstitutionCard";
      checkSubstitution: CheckBySubstitutionCardVisualData;
    }
  | {
      kind: "cartesianGrid";
      cartesianGrid: CartesianGridVisualData;
    };

export type Year6WeeklyQuizQuestion = {
  id: string;
  lessonTag: 1 | 2 | 3;
  questionText: string;
  answerType: Year6WeeklyQuizAnswerType;
  inputType?: "integer" | "fraction" | "mixed" | "flexible_fraction" | "drag" | "mc";
  options?: string[];
  values?: string[];
  correctOrder?: string[];
  instructionText?: string;
  correctAnswer: string;
  acceptedAnswers?: string[];
  placeholder?: string;
  visual?: Year6WeeklyQuizVisual;
  feedbackCorrect: string;
  feedbackIncorrect: string;
};

export type Year6WeeklyQuizWeek = {
  weekNumber: number;
  quizTitle: string;
  weeklyFocus: string;
  lesson1Title: string;
  lesson2Title: string;
  lesson3Title: string;
  questions: Year6WeeklyQuizQuestion[];
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function needsRelationshipVisual(question: Year6WeeklyQuizQuestion) {
  const text = `${question.questionText} ${question.correctAnswer}`.toLowerCase();
  return (
    text.includes("what is x") ||
    text.includes("solve the equation") ||
    text.includes("bracket equation") ||
    text.includes("find the rule") ||
    text.includes("which rule") ||
    text.includes("what is the rule") ||
    text.includes("find the output") ||
    text.includes("what is the output") ||
    text.includes("find the input") ||
    text.includes("what is the input") ||
    text.includes("which coordinate") ||
    text.includes("new coordinate") ||
    text.includes("quadrant") ||
    text.includes("moves to") ||
    text.includes("moves right") ||
    text.includes("moves left") ||
    text.includes("moves up") ||
    text.includes("moves down") ||
    text.includes("pattern") ||
    text.includes("sequence") ||
    /\b[xy]\b/.test(text)
  );
}

function hasRelationshipVisual(question: Year6WeeklyQuizQuestion) {
  const kind = question.visual?.kind;
  return (
    kind === "patternSequenceStrip" ||
    kind === "termPredictorCard" ||
    kind === "reversePatternCard" ||
    kind === "expressionFlow" ||
    kind === "balanceEquationCard" ||
    kind === "bracketEquationCard" ||
    kind === "checkSubstitutionCard" ||
    kind === "cartesianGrid"
  );
}

function validateYear6WeeklyQuizQuestion(
  question: Year6WeeklyQuizQuestion,
  weekNumber: number,
  index: number
) {
  const label = `Year 6 Week ${weekNumber} quiz question ${index + 1}`;

  if (!isNonEmptyString(question.id)) {
    throw new Error(`[Year6WeeklyQuiz] ${label} is missing a valid id.`);
  }
  if (![1, 2, 3].includes(question.lessonTag)) {
    throw new Error(`[Year6WeeklyQuiz] ${label} has an invalid lessonTag.`);
  }
  if (!isNonEmptyString(question.questionText)) {
    throw new Error(`[Year6WeeklyQuiz] ${label} is missing questionText.`);
  }
  if (
    question.answerType !== "numeric" &&
    question.answerType !== "multipleChoice" &&
    question.answerType !== "ordering" &&
    question.answerType !== "typedShort"
  ) {
    throw new Error(`[Year6WeeklyQuiz] ${label} has an invalid answerType.`);
  }
  if (!isNonEmptyString(question.correctAnswer)) {
    throw new Error(`[Year6WeeklyQuiz] ${label} is missing correctAnswer.`);
  }
  if (!isNonEmptyString(question.feedbackCorrect)) {
    throw new Error(`[Year6WeeklyQuiz] ${label} is missing feedbackCorrect.`);
  }
  if (!isNonEmptyString(question.feedbackIncorrect)) {
    throw new Error(`[Year6WeeklyQuiz] ${label} is missing feedbackIncorrect.`);
  }

  if (question.answerType === "multipleChoice") {
    if (!Array.isArray(question.options) || question.options.length < 2) {
      throw new Error(`[Year6WeeklyQuiz] ${label} must have a valid options array.`);
    }
    if (!question.options.every((option) => isNonEmptyString(option))) {
      throw new Error(`[Year6WeeklyQuiz] ${label} has an empty option value.`);
    }
    if (!question.options.includes(question.correctAnswer)) {
      throw new Error(
        `[Year6WeeklyQuiz] ${label} correctAnswer must exactly match one of the option strings.`
      );
    }
  }

  if (question.answerType === "ordering") {
    if (!Array.isArray(question.values) || question.values.length < 2) {
      throw new Error(`[Year6WeeklyQuiz] ${label} must have values for ordering.`);
    }
    if (!Array.isArray(question.correctOrder) || question.correctOrder.length !== question.values.length) {
      throw new Error(`[Year6WeeklyQuiz] ${label} must have a valid correctOrder.`);
    }
  }

  if (question.answerType === "typedShort") {
    if (!Array.isArray(question.acceptedAnswers) || question.acceptedAnswers.length === 0) {
      throw new Error(`[Year6WeeklyQuiz] ${label} typedShort questions must provide acceptedAnswers.`);
    }
  }

  if (needsRelationshipVisual(question) && !hasRelationshipVisual(question)) {
    throw new Error(
      `[Year6WeeklyQuiz] ${label} needs a visible equation, rule, pattern, table, or coordinate visual.`
    );
  }
}

function validateYear6WeeklyQuizWeek(week: Year6WeeklyQuizWeek) {
  if (!isNonEmptyString(week.quizTitle) || !isNonEmptyString(week.weeklyFocus)) {
    throw new Error(`[Year6WeeklyQuiz] Week ${week.weekNumber} is missing quiz metadata.`);
  }
  if (
    !isNonEmptyString(week.lesson1Title) ||
    !isNonEmptyString(week.lesson2Title) ||
    !isNonEmptyString(week.lesson3Title)
  ) {
    throw new Error(`[Year6WeeklyQuiz] Week ${week.weekNumber} is missing lesson titles.`);
  }
  if (!Array.isArray(week.questions) || week.questions.length === 0) {
    throw new Error(`[Year6WeeklyQuiz] Week ${week.weekNumber} has no questions.`);
  }
  week.questions.forEach((question, index) =>
    validateYear6WeeklyQuizQuestion(question, week.weekNumber, index)
  );
}

const year6WeeklyQuizWeeks: Record<number, Year6WeeklyQuizWeek> = {
  1: {
    weekNumber: 1,
    quizTitle: "Week 1 Quiz — Decimal Foundations",
    weeklyFocus: "Decimal Foundations",
    lesson1Title: "Decimal Place Value to Thousandths",
    lesson2Title: "Add & Subtract Decimals",
    lesson3Title: "Estimate & Check with Decimals",
    questions: [
      {
        id: "y6w1q1",
        lessonTag: 1,
        questionText: "What is the value of the 6 in 3.264?",
        answerType: "numeric",
        correctAnswer: "0.06",
        feedbackCorrect: "Precision locked.",
        feedbackIncorrect: "Check the place value.",
      },
      {
        id: "y6w1q2",
        lessonTag: 1,
        questionText: "Which digit is in the thousandths place in 2.907?",
        answerType: "numeric",
        correctAnswer: "7",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "Look closely at thousandths.",
      },
      {
        id: "y6w1q3",
        lessonTag: 1,
        questionText: "Expand 4.506.",
        answerType: "multipleChoice",
        options: ["4 + 0.5 + 0.006", "4 + 0.05 + 0.006", "4 + 0.5 + 0.06"],
        correctAnswer: "4 + 0.5 + 0.006",
        feedbackCorrect: "Clean decimal thinking.",
        feedbackIncorrect: "Break each place correctly.",
      },
      {
        id: "y6w1q4",
        lessonTag: 1,
        questionText: "Which is larger?",
        answerType: "multipleChoice",
        options: ["0.5", "0.45", "0.405"],
        correctAnswer: "0.5",
        feedbackCorrect: "Good judgement.",
        feedbackIncorrect: "Compare the tenths first.",
      },
      {
        id: "y6w1q5",
        lessonTag: 1,
        questionText: "What is 0.809 in words?",
        answerType: "multipleChoice",
        options: [
          "eight hundred and nine thousandths",
          "eighty-nine hundredths",
          "eight and nine thousandths",
        ],
        correctAnswer: "eight hundred and nine thousandths",
        feedbackCorrect: "Strong place value.",
        feedbackIncorrect: "Read each place carefully.",
      },
      {
        id: "y6w1q6",
        lessonTag: 2,
        questionText: "3.456 + 5.678 = ?",
        answerType: "numeric",
        correctAnswer: "9.134",
        feedbackCorrect: "Accurate calculation.",
        feedbackIncorrect: "Line up the decimal places.",
      },
      {
        id: "y6w1q7",
        lessonTag: 2,
        questionText: "7.82 − 3.47 = ?",
        answerType: "numeric",
        correctAnswer: "4.35",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "Watch the regrouping.",
      },
      {
        id: "y6w1q8",
        lessonTag: 2,
        questionText: "6.305 + 2.19 = ?",
        answerType: "numeric",
        correctAnswer: "8.495",
        feedbackCorrect: "Clean working.",
        feedbackIncorrect: "Check each place value.",
      },
      {
        id: "y6w1q9",
        lessonTag: 2,
        questionText: "10 − 4.372 = ?",
        answerType: "numeric",
        correctAnswer: "5.628",
        feedbackCorrect: "Strong thinking.",
        feedbackIncorrect: "Be careful subtracting across decimals.",
      },
      {
        id: "y6w1q10",
        lessonTag: 2,
        questionText: "9.5 − 4.275 = ?",
        answerType: "numeric",
        correctAnswer: "5.225",
        feedbackCorrect: "Precision locked.",
        feedbackIncorrect: "Check decimal alignment.",
      },
      {
        id: "y6w1q11",
        lessonTag: 3,
        questionText: "4.567 + 3.289 is closest to:",
        answerType: "multipleChoice",
        options: ["7", "8", "9"],
        correctAnswer: "8",
        feedbackCorrect: "Sharp estimate.",
        feedbackIncorrect: "Round and check the size.",
      },
      {
        id: "y6w1q12",
        lessonTag: 3,
        questionText: "Is this correct? 7.2 + 3.8 = 10.9",
        answerType: "multipleChoice",
        options: ["Correct", "Incorrect"],
        correctAnswer: "Incorrect",
        feedbackCorrect: "Nice catch.",
        feedbackIncorrect: "Check the size of the numbers.",
      },
      {
        id: "y6w1q13",
        lessonTag: 3,
        questionText: "Which is closest to 5?",
        answerType: "multipleChoice",
        options: ["4.89", "5.12", "5.01"],
        correctAnswer: "5.01",
        feedbackCorrect: "Good judgement.",
        feedbackIncorrect: "Compare the distance from 5.",
      },
      {
        id: "y6w1q14",
        lessonTag: 3,
        questionText: "What went wrong? 4.56 + 2.3 = 4.79",
        answerType: "multipleChoice",
        options: [
          "Decimal places were not aligned",
          "The numbers were multiplied",
          "Nothing went wrong",
        ],
        correctAnswer: "Decimal places were not aligned",
        feedbackCorrect: "Nice catch.",
        feedbackIncorrect: "Check how the decimals are lined up.",
      },
      {
        id: "y6w1q15",
        lessonTag: 3,
        questionText: "Is this correct? 6.78 − 2.91 = 3.87",
        answerType: "multipleChoice",
        options: ["Correct", "Incorrect"],
        correctAnswer: "Correct",
        feedbackCorrect: "Strong checking.",
        feedbackIncorrect: "Recheck the subtraction.",
      },
    ],
  },
  2: {
    weekNumber: 2,
    quizTitle: "Week 2 Quiz — Number Properties",
    weeklyFocus: "Number Properties",
    lesson1Title: "Prime vs Composite Numbers",
    lesson2Title: "Factors & Multiples",
    lesson3Title: "Square Numbers & Patterns",
    questions: [
      {
        id: "y6w2q1",
        lessonTag: 1,
        questionText: "What is the only prime number between 20 and 28?",
        answerType: "numeric",
        correctAnswer: "23",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "23 has only the factors 1 and 23; 21, 22, 24, 25, 26 and 27 all have other factors.",
      },
      {
        id: "y6w2q2",
        lessonTag: 1,
        questionText: "What is the smallest prime number greater than 13?",
        answerType: "numeric",
        correctAnswer: "17",
        feedbackCorrect: "Strong number sense.",
        feedbackIncorrect: "14, 15 and 16 have other factors, but 17 is only divisible by 1 and 17.",
      },
      {
        id: "y6w2q3",
        lessonTag: 1,
        questionText: "Which statement is true?",
        answerType: "multipleChoice",
        options: ["All odd numbers are prime", "2 is the only even prime", "1 is prime"],
        correctAnswer: "2 is the only even prime",
        feedbackCorrect: "Good check.",
        feedbackIncorrect: "Look for the one rule that always works.",
      },
      {
        id: "y6w2q4",
        lessonTag: 1,
        questionText: "39 is composite. Type a factor of 39 that is not 1 or 39.",
        answerType: "numeric",
        correctAnswer: "3",
        acceptedAnswers: ["13"],
        feedbackCorrect: "Prime identified.",
        feedbackIncorrect: "3 × 13 = 39, so 3 and 13 are factors.",
      },
      {
        id: "y6w2q5",
        lessonTag: 1,
        questionText: "51 cannot be prime. 51 = 3 × ?",
        answerType: "numeric",
        correctAnswer: "17",
        feedbackCorrect: "Clean thinking.",
        feedbackIncorrect: "51 ÷ 3 = 17, so 51 = 3 × 17.",
      },
      {
        id: "y6w2q6",
        lessonTag: 2,
        questionText: "What is the smallest number that is a multiple of both 4 and 6?",
        answerType: "numeric",
        correctAnswer: "12",
        feedbackCorrect: "Good connection.",
        feedbackIncorrect: "Multiples of 4: 4, 8, 12. Multiples of 6: 6, 12. The first shared one is 12.",
      },
      {
        id: "y6w2q7",
        lessonTag: 2,
        questionText: "What is the largest number that is a factor of both 18 and 24?",
        answerType: "numeric",
        correctAnswer: "6",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "Factors of 18: 1, 2, 3, 6, 9, 18. Factors of 24: 1, 2, 3, 4, 6, 8, 12, 24. The largest shared one is 6.",
      },
      {
        id: "y6w2q8",
        lessonTag: 2,
        questionText: "Type a number between 20 and 40 that is a multiple of both 3 and 5.",
        answerType: "numeric",
        correctAnswer: "30",
        feedbackCorrect: "Pattern recognised.",
        feedbackIncorrect: "Multiples of both 3 and 5 are multiples of 15: 15, 30, 45. Only 30 is between 20 and 40.",
      },
      {
        id: "y6w2q9",
        lessonTag: 2,
        questionText: "What is the next multiple of 6 after 42?",
        answerType: "numeric",
        correctAnswer: "48",
        feedbackCorrect: "Strong number sense.",
        feedbackIncorrect: "42 + 6 = 48.",
      },
      {
        id: "y6w2q10",
        lessonTag: 2,
        questionText: "Two events happen every 4 and 10 minutes. After how many minutes do they first happen together?",
        answerType: "numeric",
        correctAnswer: "20",
        feedbackCorrect: "Good connection.",
        feedbackIncorrect: "Multiples of 4: 4, 8, 12, 16, 20. Multiples of 10: 10, 20. They first meet at 20.",
      },
      {
        id: "y6w2q11",
        lessonTag: 3,
        questionText: "What is the only square number between 30 and 40?",
        answerType: "numeric",
        correctAnswer: "36",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "6 × 6 = 36. 5² = 25 and 7² = 49 are outside.",
      },
      {
        id: "y6w2q12",
        lessonTag: 3,
        questionText: "What is 9²?",
        answerType: "numeric",
        correctAnswer: "81",
        feedbackCorrect: "Pattern recognised.",
        feedbackIncorrect: "9² = 9 × 9 = 81.",
      },
      {
        id: "y6w2q13",
        lessonTag: 3,
        questionText: "Type a whole number that is between 7² and 8².",
        answerType: "numeric",
        correctAnswer: "55",
        acceptedAnswers: ["50", "51", "52", "53", "54", "56", "57", "58", "59", "60", "61", "62", "63"],
        feedbackCorrect: "Strong number sense.",
        feedbackIncorrect: "7² = 49 and 8² = 64, so any number from 50 to 63 is between them.",
      },
      {
        id: "y6w2q14",
        lessonTag: 3,
        questionText: "Which square number is closest to 50?",
        answerType: "numeric",
        correctAnswer: "49",
        feedbackCorrect: "Quick thinking.",
        feedbackIncorrect: "7² = 49 is 1 away from 50; 8² = 64 is 14 away.",
      },
      {
        id: "y6w2q15",
        lessonTag: 3,
        questionText: "1 → 4 → 9 → 16\n+3 +5 +7\n\nWhat is the next difference?",
        answerType: "numeric",
        correctAnswer: "9",
        acceptedAnswers: ["+9"],
        feedbackCorrect: "Pattern recognised.",
        feedbackIncorrect: "The differences go up by 2 each time: +3, +5, +7, then +9.",
      },
    ],
  },
  3: {
    weekNumber: 3,
    quizTitle: "Week 3 Quiz — Decimal Scaling & Application",
    weeklyFocus: "Decimal Scaling & Application",
    lesson1Title: "Multiply Decimals by 10, 100, 1000",
    lesson2Title: "Divide Decimals by 10, 100, 1000",
    lesson3Title: "Mixed Decimal Scaling Problems",
    questions: [
      {
        id: "y6w3q1",
        lessonTag: 1,
        questionText: "Fill in the blank: __ × 10 = 80.4",
        answerType: "numeric",
        correctAnswer: "8.04",
        feedbackCorrect: "Strong scaling.",
        feedbackIncorrect: "Think about what number becomes 80.4 when multiplied by 10.",
      },
      {
        id: "y6w3q2",
        lessonTag: 1,
        questionText: "What is 0.56 × 10?",
        answerType: "numeric",
        correctAnswer: "5.6",
        feedbackCorrect: "Clean shift.",
        feedbackIncorrect: "× 10 moves each digit one place to the left: 0.56 × 10 = 5.6.",
      },
      {
        id: "y6w3q3",
        lessonTag: 1,
        questionText: "What is 7.21 × 100?",
        answerType: "numeric",
        correctAnswer: "721",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "× 100 moves each digit two places to the left: 7.21 × 100 = 721.",
      },
      {
        id: "y6w3q4",
        lessonTag: 1,
        questionText: "Which is correct?",
        answerType: "multipleChoice",
        options: ["0.09 × 100 = 9", "0.09 × 100 = 0.9", "0.09 × 100 = 90"],
        correctAnswer: "0.09 × 100 = 9",
        feedbackCorrect: "Good place value thinking.",
        feedbackIncorrect: "Check how the value changes when multiplying by 100.",
      },
      {
        id: "y6w3q5",
        lessonTag: 1,
        questionText: "Which is larger?",
        answerType: "multipleChoice",
        options: ["0.45", "0.45 × 10", "0.45 ÷ 10"],
        correctAnswer: "0.45 × 10",
        feedbackCorrect: "Correct — multiplying by 10 increases the value.",
        feedbackIncorrect: "Multiplying by 10 makes the number larger.",
      },
      {
        id: "y6w3q6",
        lessonTag: 2,
        questionText: "Fill in the blank: __ ÷ 100 = 3.2",
        answerType: "numeric",
        correctAnswer: "320",
        feedbackCorrect: "Strong reverse scaling.",
        feedbackIncorrect: "Think about what number becomes 3.2 when divided by 100.",
      },
      {
        id: "y6w3q7",
        lessonTag: 2,
        questionText: "What is 5.6 ÷ 10?",
        answerType: "numeric",
        correctAnswer: "0.56",
        feedbackCorrect: "Clean scaling down.",
        feedbackIncorrect: "÷ 10 moves each digit one place to the right: 5.6 ÷ 10 = 0.56.",
      },
      {
        id: "y6w3q8",
        lessonTag: 2,
        questionText: "What is 78 ÷ 100?",
        answerType: "numeric",
        correctAnswer: "0.78",
        feedbackCorrect: "Nice work.",
        feedbackIncorrect: "÷ 100 moves each digit two places to the right: 78 ÷ 100 = 0.78.",
      },
      {
        id: "y6w3q9",
        lessonTag: 2,
        questionText: "Which is correct?",
        answerType: "multipleChoice",
        options: ["6700 ÷ 1000 = 6.7", "6700 ÷ 1000 = 67", "6700 ÷ 1000 = 0.67"],
        correctAnswer: "6700 ÷ 1000 = 6.7",
        feedbackCorrect: "Strong place value control.",
        feedbackIncorrect: "Check the size after dividing by 1000.",
      },
      {
        id: "y6w3q10",
        lessonTag: 2,
        questionText: "Which is smaller?",
        answerType: "multipleChoice",
        options: ["0.45", "0.45 ÷ 10", "0.45 × 10"],
        correctAnswer: "0.45 ÷ 10",
        feedbackCorrect: "Correct — dividing by 10 makes the value smaller.",
        feedbackIncorrect: "Dividing by 10 scales the number down.",
      },
      {
        id: "y6w3q11",
        lessonTag: 3,
        questionText: "What operation changes 3.4 to 340?",
        answerType: "multipleChoice",
        options: ["×10", "×100", "÷10"],
        correctAnswer: "×100",
        feedbackCorrect: "Good decision.",
        feedbackIncorrect: "3.4 becomes 340 by scaling up two places.",
      },
      {
        id: "y6w3q12",
        lessonTag: 3,
        questionText: "What operation changes 5.6 to 0.056?",
        answerType: "multipleChoice",
        options: ["×10", "÷10", "÷100"],
        correctAnswer: "÷100",
        feedbackCorrect: "Nice scaling choice.",
        feedbackIncorrect: "The number becomes smaller by two places.",
      },
      {
        id: "y6w3q13",
        lessonTag: 3,
        questionText: "2.4 × 300 = ?",
        answerType: "numeric",
        correctAnswer: "720",
        placeholder: "Type the answer",
        feedbackCorrect: "Strong scaling.",
        feedbackIncorrect: "Multiply 2.4 by 3, then multiply by 100: 7.2 × 100 = 720.",
      },
      {
        id: "y6w3q14",
        lessonTag: 3,
        questionText: "Is this reasonable? 6.7 ÷ 10 = 67",
        answerType: "multipleChoice",
        options: ["Yes", "No"],
        correctAnswer: "No",
        feedbackCorrect: "Nice catch.",
        feedbackIncorrect: "Dividing by 10 should make the number smaller.",
      },
      {
        id: "y6w3q15",
        lessonTag: 3,
        questionText: "3.6 ÷ 40 = ?",
        answerType: "numeric",
        correctAnswer: "0.09",
        placeholder: "Type the answer",
        feedbackCorrect: "Correct — strong place value thinking.",
        feedbackIncorrect: "Divide 3.6 by 4, then divide by 10: 0.9 ÷ 10 = 0.09.",
      },
    ],
  },
  4: {
    weekNumber: 4,
    quizTitle: "Week 4 Quiz — Integers & Number Lines",
    weeklyFocus: "Integers & Number Lines",
    lesson1Title: "Integers on Number Lines",
    lesson2Title: "Moving Along the Number Line",
    lesson3Title: "Integer Contexts",
    questions: [
      {
        id: "y6w4q1",
        lessonTag: 1,
        questionText: "Which integer is marked on the number line?",
        answerType: "multipleChoice",
        options: ["-7", "7", "-5", "5"],
        correctAnswer: "-7",
        feedbackCorrect: "Strong positioning.",
        feedbackIncorrect: "Check the tick mark carefully.",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -10,
            max: 10,
            markerValue: -7,
            emphasis: "position",
          },
        },
      },
      {
        id: "y6w4q2",
        lessonTag: 1,
        questionText: "Which integer is greater?",
        answerType: "multipleChoice",
        options: ["-8", "-5", "-3"],
        correctAnswer: "-3",
        feedbackCorrect: "Correct — it sits further right.",
        feedbackIncorrect: "Further right means greater.",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -10,
            max: 10,
            highlightedValues: [-8, -5, -3],
            emphasis: "compare",
          },
        },
      },
      {
        id: "y6w4q3",
        lessonTag: 1,
        questionText: "Order from smallest to largest.",
        answerType: "ordering",
        values: ["0", "-4", "3"],
        correctOrder: ["-4", "0", "3"],
        instructionText: "Read the number line from left to right.",
        correctAnswer: "-4,0,3",
        feedbackCorrect: "Locked in from left to right.",
        feedbackIncorrect: "Use the number line and read from left to right.",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -6,
            max: 6,
            highlightedValues: [-4, 0, 3],
            emphasis: "compare",
          },
        },
      },
      {
        id: "y6w4q4",
        lessonTag: 1,
        questionText: "Which integer is closer to zero?",
        answerType: "multipleChoice",
        options: ["-2", "-5", "-8"],
        correctAnswer: "-2",
        feedbackCorrect: "Nice distance thinking.",
        feedbackIncorrect: "Closer to zero means fewer spaces away.",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -10,
            max: 10,
            highlightedValues: [-2, -5, -8],
            emphasis: "distance",
          },
        },
      },
      {
        id: "y6w4q5",
        lessonTag: 1,
        questionText: "You start at 5 and move 8 spaces left. Where are you?",
        answerType: "numeric",
        correctAnswer: "-3",
        placeholder: "Type the integer",
        feedbackCorrect: "Nice integer movement.",
        feedbackIncorrect: "Start at 5 and move 8 spaces left.",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -10,
            max: 10,
            startValue: 5,
            movement: -8,
            hideEnd: true,
            showArrow: true,
            emphasis: "movement",
          },
        },
      },
      {
        id: "y6w4q6",
        lessonTag: 2,
        questionText: "Start at -3 and move 8 places right. Where do you land?",
        answerType: "numeric",
        correctAnswer: "5",
        placeholder: "Type the integer",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -12,
            max: 12,
            startValue: -3,
            movement: 8,
            hideEnd: true,
            showArrow: true,
            emphasis: "movement",
          },
        },
        feedbackCorrect: "Clean movement across zero.",
        feedbackIncorrect: "Start at -3 and count 8 places right: you land on 5.",
      },
      {
        id: "y6w4q7",
        lessonTag: 2,
        questionText: "Start at 7 and move 12 places left. Where do you land?",
        answerType: "numeric",
        correctAnswer: "-5",
        placeholder: "Type the integer",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -12,
            max: 12,
            startValue: 7,
            movement: -12,
            hideEnd: true,
            showArrow: true,
            emphasis: "movement",
          },
        },
        feedbackCorrect: "Strong number line thinking.",
        feedbackIncorrect: "Start at 7 and count 12 places left: you land on -5.",
      },
      {
        id: "y6w4q8",
        lessonTag: 2,
        questionText: "Which move takes you from -4 to 5 on the number line?",
        answerType: "multipleChoice",
        options: ["Move 9 right", "Move 9 left", "Move 1 right"],
        correctAnswer: "Move 9 right",
        feedbackCorrect: "Good direction control.",
        feedbackIncorrect: "From -4 to 0 is 4 places right, then 5 more: 9 places right.",
      },
      {
        id: "y6w4q9",
        lessonTag: 2,
        questionText: "Start at -6 and move 9 places right. Where do you land?",
        answerType: "numeric",
        correctAnswer: "3",
        placeholder: "Type the integer",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -12,
            max: 12,
            startValue: -6,
            movement: 9,
            hideEnd: true,
            showArrow: true,
            emphasis: "movement",
          },
        },
        feedbackCorrect: "Nice work crossing zero.",
        feedbackIncorrect: "Start at -6 and count 9 places right: you land on 3.",
      },
      {
        id: "y6w4q10",
        lessonTag: 2,
        questionText: "Start at 4 and move 11 places left. Where do you land?",
        answerType: "numeric",
        correctAnswer: "-7",
        placeholder: "Type the integer",
        visual: {
          kind: "numberLine",
          numberLine: {
            type: "integer_number_line",
            min: -12,
            max: 12,
            startValue: 4,
            movement: -11,
            hideEnd: true,
            showArrow: true,
            emphasis: "movement",
          },
        },
        feedbackCorrect: "Locked in.",
        feedbackIncorrect: "Start at 4 and count 11 places left: you land on -7.",
      },
      {
        id: "y6w4q11",
        lessonTag: 3,
        questionText: "A temperature changes from -4°C to 3°C. What happened?",
        answerType: "multipleChoice",
        options: ["It rose 7°C", "It dropped 7°C", "It rose 1°C", "It dropped 1°C"],
        correctAnswer: "It rose 7°C",
        feedbackCorrect: "Strong interpretation.",
        feedbackIncorrect: "Track the movement from -4 to 3.",
        visual: {
          kind: "integerContext",
          contextVisual: {
            type: "integer_context",
            context: "temperature",
            title: "Temperature change",
            currentValue: -4,
            change: 7,
            endValue: 3,
            currentLabel: "Start",
            endLabel: "End",
            hidePrimaryChange: true,
            unitSuffix: "°C",
            noteText: "Read the start and end, then decide what changed.",
            numberLine: {
              type: "integer_number_line",
              min: -10,
              max: 10,
              highlightedValues: [-4, 3],
              emphasis: "compare",
            },
          },
        },
      },
      {
        id: "y6w4q12",
        lessonTag: 3,
        questionText: "A player's score goes from -11 to -1. What is the change?",
        answerType: "numeric",
        correctAnswer: "10",
        acceptedAnswers: ["+10"],
        placeholder: "Type the integer",
        feedbackCorrect: "Nice reasoning.",
        feedbackIncorrect: "Find how far the score moved from -11 to -1.",
        visual: {
          kind: "integerContext",
          contextVisual: {
            type: "integer_context",
            context: "score",
            title: "Score change",
            currentValue: -11,
            change: 10,
            endValue: -1,
            currentLabel: "From",
            endLabel: "To",
            hidePrimaryChange: true,
            noteText: "Interpret the score change before you calculate it.",
            numberLine: {
              type: "integer_number_line",
              min: -15,
              max: 5,
              highlightedValues: [-11, -1],
              emphasis: "distance",
            },
          },
        },
      },
      {
        id: "y6w4q13",
        lessonTag: 3,
        questionText: "A temperature ends at 3°C after rising 8°C. What was the starting temperature?",
        answerType: "numeric",
        correctAnswer: "-5",
        placeholder: "Type the integer",
        feedbackCorrect: "Strong inverse thinking.",
        feedbackIncorrect: "Work backwards from 3°C.",
        visual: {
          kind: "integerContext",
          contextVisual: {
            type: "integer_context",
            context: "temperature",
            title: "Temperature reverse",
            currentValue: 3,
            change: 8,
            currentLabel: "End",
            changeLabel: "Rise",
            unitSuffix: "°C",
            noteText: "Use the ending temperature, then reverse the rise.",
            numberLine: {
              type: "integer_number_line",
              min: -10,
              max: 10,
              markerValue: 3,
              emphasis: "position",
            },
          },
        },
      },
      {
        id: "y6w4q14",
        lessonTag: 3,
        questionText: "You start on floor -5. You go up 12 floors, then down 9 floors. Where are you now?",
        answerType: "numeric",
        correctAnswer: "-2",
        placeholder: "Type the integer",
        feedbackCorrect: "You tracked both steps well.",
        feedbackIncorrect: "Track each movement in order.",
        visual: {
          kind: "integerContext",
          contextVisual: {
            type: "integer_context",
            context: "elevator",
            title: "Lift journey",
            currentValue: -5,
            change: 12,
            secondaryChange: -9,
            currentLabel: "Start",
            changeLabel: "Up",
            secondaryChangeLabel: "Then down",
            noteText: "Track each movement in order.",
            numberLine: {
              type: "integer_number_line",
              min: -12,
              max: 12,
              markerValue: -5,
              emphasis: "movement",
            },
          },
        },
      },
      {
        id: "y6w4q15",
        lessonTag: 3,
        questionText: "A bank balance is -$20. You deposit $15, then spend $12. What is the final balance?",
        answerType: "numeric",
        correctAnswer: "-17",
        placeholder: "Type the integer",
        feedbackCorrect: "Good multi-step thinking.",
        feedbackIncorrect: "Deposit moves up; spending moves down.",
        visual: {
          kind: "integerContext",
          contextVisual: {
            type: "integer_context",
            context: "balance",
            title: "Balance tracker",
            currentValue: -20,
            change: 15,
            secondaryChange: -12,
            currentLabel: "Start",
            changeLabel: "Deposit",
            secondaryChangeLabel: "Then spend",
            unitPrefix: "$",
            noteText: "Apply both money changes in order.",
            numberLine: {
              type: "integer_number_line",
              min: -24,
              max: 4,
              markerValue: -20,
              emphasis: "movement",
            },
          },
        },
      },
    ],
  },
  5: {
    weekNumber: 5,
    quizTitle: "Week 5 Quiz — Fractions & Equivalence",
    weeklyFocus: "Fractions & Equivalence",
    lesson1Title: "Equivalent Fractions",
    lesson2Title: "Ordering Fractions",
    lesson3Title: "Mixed Numbers & Improper Fractions",
    questions: [
      {
        id: "y6w5q1",
        lessonTag: 1,
        questionText: "Which is equivalent to 3/4?",
        answerType: "multipleChoice",
        options: ["6/8", "9/16", "3/8"],
        correctAnswer: "6/8",
        feedbackCorrect: "Nice equivalence check.",
        feedbackIncorrect: "Scale both parts by the same number.",
      },
      {
        id: "y6w5q2",
        lessonTag: 1,
        questionText: "5/6 = ? / 18",
        answerType: "numeric",
        correctAnswer: "15",
        placeholder: "Type the integer",
        feedbackCorrect: "Strong scaling.",
        feedbackIncorrect: "Multiply both parts by the same number.",
      },
      {
        id: "y6w5q3",
        lessonTag: 1,
        questionText: "Simplify 12/18.",
        answerType: "numeric",
        correctAnswer: "2/3",
        placeholder: "Type the fraction",
        feedbackCorrect: "Clean simplification.",
        feedbackIncorrect: "Divide numerator and denominator by the same number.",
      },
      {
        id: "y6w5q4",
        lessonTag: 1,
        questionText: "Which is equivalent to 5/8?",
        answerType: "multipleChoice",
        options: ["10/16", "15/16", "5/16"],
        correctAnswer: "10/16",
        feedbackCorrect: "Good equivalence thinking.",
        feedbackIncorrect: "Scale both parts equally.",
      },
      {
        id: "y6w5q5",
        lessonTag: 1,
        questionText: "Do these represent the same value?",
        answerType: "multipleChoice",
        options: ["Yes", "No"],
        correctAnswer: "Yes",
        feedbackCorrect: "Matched perfectly.",
        feedbackIncorrect: "Look at how much of each bar is shaded.",
        visual: {
          kind: "equivalentFractionYesNo",
          left: { numerator: 1, denominator: 2 },
          right: { numerator: 3, denominator: 6 },
        },
      },
      {
        id: "y6w5q6",
        lessonTag: 2,
        questionText: "Which is larger?",
        answerType: "multipleChoice",
        options: ["4/5", "9/10", "Equal"],
        correctAnswer: "9/10",
        feedbackCorrect: "Smart strategy.",
        feedbackIncorrect: "Try scaling one fraction.",
      },
      {
        id: "y6w5q7",
        lessonTag: 2,
        questionText: "Which is greater: 5/6 or 7/9?",
        answerType: "numeric",
        correctAnswer: "5/6",
        placeholder: "Type the fraction",
        feedbackCorrect: "Strong comparison.",
        feedbackIncorrect: "Think about distance from 1.",
      },
      {
        id: "y6w5q8",
        lessonTag: 2,
        questionText: "Which fraction is closest to 1?",
        answerType: "multipleChoice",
        options: ["7/8", "5/8", "3/8"],
        correctAnswer: "7/8",
        feedbackCorrect: "Good benchmark thinking.",
        feedbackIncorrect: "Check which fraction is nearest to a whole.",
      },
      {
        id: "y6w5q9",
        lessonTag: 2,
        questionText: "Order from smallest to largest.",
        answerType: "ordering",
        values: ["5/6", "2/3", "3/4"],
        correctOrder: ["2/3", "3/4", "5/6"],
        instructionText: "Drag the cards into order from smallest to largest.",
        correctAnswer: "2/3,3/4,5/6",
        feedbackCorrect: "Ordered by size — smallest to largest.",
        feedbackIncorrect: "Compare how close each is to 1.",
      },
      {
        id: "y6w5q10",
        lessonTag: 2,
        questionText: "Order from smallest to largest.",
        answerType: "ordering",
        values: ["3/5", "7/10", "2/3"],
        correctOrder: ["3/5", "2/3", "7/10"],
        instructionText: "Drag the cards into order from smallest to largest.",
        correctAnswer: "3/5,2/3,7/10",
        feedbackCorrect: "Ordered by size — smallest to largest.",
        feedbackIncorrect: "Compare how close each is to 1.",
      },
      {
        id: "y6w5q11",
        lessonTag: 3,
        questionText: "Write 11/4 as a mixed number.",
        answerType: "numeric",
        correctAnswer: "2 3/4",
        placeholder: "Type the mixed number",
        feedbackCorrect: "Good use of mixed numbers.",
        feedbackIncorrect: "How many wholes and what fraction remain?",
      },
      {
        id: "y6w5q12",
        lessonTag: 3,
        questionText: "Convert 1 2/3 to an improper fraction.",
        answerType: "numeric",
        correctAnswer: "5/3",
        placeholder: "Type the fraction",
        feedbackCorrect: "Nice conversion.",
        feedbackIncorrect: "Convert the whole to thirds, then add the extra part.",
      },
      {
        id: "y6w5q13",
        lessonTag: 3,
        questionText: "Which value is closest to 2?",
        answerType: "multipleChoice",
        options: ["7/3", "9/5", "11/6"],
        correctAnswer: "11/6",
        feedbackCorrect: "Strong number sense.",
        feedbackIncorrect: "Think about the distance from 2.",
      },
      {
        id: "y6w5q14",
        lessonTag: 3,
        questionText: "A student says: “5/8 is bigger than 3/4 because 5 > 3”. Is this correct?",
        answerType: "multipleChoice",
        options: ["Yes", "No"],
        correctAnswer: "No",
        feedbackCorrect: "Nice reasoning.",
        feedbackIncorrect: "Compare the fraction values, not just the numbers.",
      },
      {
        id: "y6w5q15",
        lessonTag: 3,
        questionText: "A tank is 3/4 full. Another tank is 5/6 full. Which tank has more water?",
        answerType: "numeric",
        correctAnswer: "5/6",
        placeholder: "Type the fraction",
        feedbackCorrect: "Strong comparison.",
        feedbackIncorrect: "Compare the sizes of the two fractions.",
      },
    ],
  },
  6: {
    weekNumber: 6,
    quizTitle: "Week 6 Quiz — Fraction Operations",
    weeklyFocus: "Common denominators, fraction operations, and real-world fraction problems",
    lesson1Title: "Common Denominators (Efficient Strategies)",
    lesson2Title: "Add & Subtract Fractions",
    lesson3Title: "Fraction Word Problems",
    questions: [
      {
        id: "y6w6q1",
        lessonTag: 1,
        questionText: "Find the lowest common denominator of 3/4 and 5/6.",
        answerType: "numeric",
        inputType: "integer",
        correctAnswer: "12",
        placeholder: "Type the integer",
        feedbackCorrect: "Efficient denominator choice.",
        feedbackIncorrect: "List multiples of 6 and 4. The first shared one is the LCD.",
      },
      {
        id: "y6w6q2",
        lessonTag: 1,
        questionText: "Which is the best common denominator for 4/9 and 5/6?",
        answerType: "multipleChoice",
        options: ["18", "36", "54"],
        correctAnswer: "18",
        feedbackCorrect: "18 is the lowest common denominator.",
        feedbackIncorrect: "Choose the smallest denominator both fractions can use.",
      },
      {
        id: "y6w6q3",
        lessonTag: 1,
        questionText: "Find the lowest common denominator of 5/6 and 3/8.",
        answerType: "numeric",
        inputType: "integer",
        correctAnswer: "24",
        placeholder: "Type the integer",
        feedbackCorrect: "Good factor thinking.",
        feedbackIncorrect: "Find the first shared multiple of 6 and 8.",
      },
      {
        id: "y6w6q4",
        lessonTag: 1,
        questionText: "Which pair has the largest lowest common denominator?",
        answerType: "multipleChoice",
        options: ["1/4 and 1/6", "1/3 and 1/8", "1/2 and 1/10"],
        correctAnswer: "1/3 and 1/8",
        feedbackCorrect: "3 and 8 have no common factor, so the LCD is 24.",
        feedbackIncorrect: "Compare the LCDs: 12, 24, and 10.",
      },
      {
        id: "y6w6q5",
        lessonTag: 1,
        questionText: "Find the lowest common denominator of 1/2, 2/3, and 3/4.",
        answerType: "numeric",
        inputType: "integer",
        correctAnswer: "12",
        placeholder: "Type the integer",
        feedbackCorrect: "Strong denominator reasoning.",
        feedbackIncorrect: "Find one denominator that works for 2, 3, and 4.",
      },
      {
        id: "y6w6q6",
        lessonTag: 2,
        questionText: "2/3 + 3/4 = ?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "17/12",
        placeholder: "Type a fraction or mixed number",
        feedbackCorrect: "Nice work choosing a common denominator.",
        feedbackIncorrect: "Use denominator 12, then add the numerators.",
      },
      {
        id: "y6w6q7",
        lessonTag: 2,
        questionText: "7/8 - 1/6 = ?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "17/24",
        placeholder: "Type a fraction or mixed number",
        feedbackCorrect: "Clean subtraction.",
        feedbackIncorrect: "Use denominator 24 before subtracting.",
      },
      {
        id: "y6w6q8",
        lessonTag: 2,
        questionText: "Which answer is correct for 2/3 + 5/12?",
        answerType: "multipleChoice",
        options: ["13/12", "7/15", "1"],
        correctAnswer: "13/12",
        feedbackCorrect: "Correct — 2/3 becomes 8/12.",
        feedbackIncorrect: "Rewrite 2/3 as 8/12, then add 5/12.",
      },
      {
        id: "y6w6q9",
        lessonTag: 2,
        questionText: "4 2/3 - 1 5/6 = ?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "17/6",
        placeholder: "Type a fraction or mixed number",
        feedbackCorrect: "Strong mixed-number subtraction.",
        feedbackIncorrect: "Convert to sixths, then subtract carefully.",
      },
      {
        id: "y6w6q10",
        lessonTag: 2,
        questionText: "7/8 + 5/12 - 1/6 = ?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "9/8",
        placeholder: "Type a fraction or mixed number",
        feedbackCorrect: "Great multi-step fraction work.",
        feedbackIncorrect: "Use denominator 24 and track each step in order.",
      },
      {
        id: "y6w6q11",
        lessonTag: 3,
        questionText:
          "A runner completes 2/5 km in the morning and 3/4 km in the afternoon. How far did they run in total?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "23/20",
        placeholder: "Type a fraction or mixed number",
        feedbackCorrect: "Good total distance thinking.",
        feedbackIncorrect: "This is combining distances, so add the fractions.",
      },
      {
        id: "y6w6q12",
        lessonTag: 3,
        questionText: "A tank is 5/6 full. 1/3 is used, then another 1/6 is used. What fraction remains?",
        answerType: "multipleChoice",
        options: ["1/3", "5/6", "7/6"],
        correctAnswer: "1/3",
        visual: {
          kind: "fractionContext",
          fractionContext: {
            type: "fraction_context",
            context: "tank",
            title: "Tank remains",
            denominator: 6,
            totalUnits: 6,
            startUnits: 5,
            startLabel: "5/6",
            steps: [
              { kind: "remove", units: 2, label: "1/3", stageLabel: "Used first" },
              { kind: "remove", units: 1, label: "1/6", stageLabel: "Used again" },
            ],
          },
        },
        feedbackCorrect: "Correct — two amounts were removed.",
        feedbackIncorrect: "Start with 5/6, then subtract 1/3 and 1/6.",
      },
      {
        id: "y6w6q13",
        lessonTag: 3,
        questionText: "A recipe needs 3/5 cup of sugar. You already added 1/4 cup. How much more do you need?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "7/20",
        placeholder: "Type a fraction or mixed number",
        feedbackCorrect: "Good missing-amount reasoning.",
        feedbackIncorrect: "Find 3/5 minus 1/4.",
      },
      {
        id: "y6w6q14",
        lessonTag: 3,
        questionText: "A 2-litre tank holds 4/3 L of water. 1/6 L is used, then 5/12 L is added. How many litres are in the tank now?",
        answerType: "numeric",
        inputType: "flexible_fraction",
        correctAnswer: "19/12",
        placeholder: "Type a fraction or mixed number",
        visual: {
          kind: "fractionContext",
          fractionContext: {
            type: "fraction_context",
            context: "tank",
            title: "Tank level",
            denominator: 12,
            totalUnits: 24,
            startUnits: 16,
            startLabel: "4/3",
            steps: [
              { kind: "remove", units: 2, label: "1/6", stageLabel: "Used" },
              { kind: "add", units: 5, label: "5/12", stageLabel: "Added back" },
            ],
          },
        },
        feedbackCorrect: "You tracked both changes correctly.",
        feedbackIncorrect: "Use twelfths and track the subtraction before the addition.",
      },
      {
        id: "y6w6q15",
        lessonTag: 3,
        questionText: "A student solves 2/3 + 3/5 - 1/2 and gets 1/3. Is this reasonable?",
        answerType: "multipleChoice",
        options: ["Yes", "No"],
        correctAnswer: "No",
        feedbackCorrect: "Correct — the result should be greater than 1/2.",
        feedbackIncorrect: "Estimate first: 2/3 + 3/5 is more than 1, then subtract 1/2.",
      },
    ],
  },
  7: {
    weekNumber: 7,
    quizTitle: "Weekly Quiz",
    weeklyFocus: "Fraction Operations",
    lesson1Title: "Find a Fraction of a Quantity",
    lesson2Title: "Find a Percentage of a Quantity",
    lesson3Title: "Choose Efficient Forms",
    questions: [
      {
        id: "y6w7q1",
        lessonTag: 1,
        questionText: "Find 3/5 of 80.",
        answerType: "numeric",
        correctAnswer: "48",
        placeholder: "Type the answer",
        feedbackCorrect: "Strong thinking.",
        feedbackIncorrect: "Check your method.",
      },
      {
        id: "y6w7q2",
        lessonTag: 1,
        questionText: "Find 7/8 of 64.",
        answerType: "numeric",
        correctAnswer: "56",
        placeholder: "Type the answer",
        feedbackCorrect: "Accurate and efficient.",
        feedbackIncorrect: "Use a fraction equivalent.",
      },
      {
        id: "y6w7q3",
        lessonTag: 1,
        questionText: "Which is 2/3 of 90?",
        answerType: "multipleChoice",
        options: ["30", "60", "45"],
        correctAnswer: "60",
        feedbackCorrect: "Efficient strategy.",
        feedbackIncorrect: "Check your method.",
      },
      {
        id: "y6w7q4",
        lessonTag: 1,
        questionText: "Find 5/6 of 72.",
        answerType: "numeric",
        correctAnswer: "60",
        placeholder: "Type the answer",
        feedbackCorrect: "Accurate and efficient.",
        feedbackIncorrect: "Break the problem into parts.",
      },
      {
        id: "y6w7q5",
        lessonTag: 1,
        questionText: "A class has 36 students. 3/4 are present. How many students are present?",
        answerType: "numeric",
        correctAnswer: "27",
        placeholder: "Type the answer",
        feedbackCorrect: "Strong thinking.",
        feedbackIncorrect: "Use a fraction equivalent.",
      },
      {
        id: "y6w7q6",
        lessonTag: 2,
        questionText: "Find 25% of 84.",
        answerType: "numeric",
        correctAnswer: "21",
        acceptedAnswers: ["21.0"],
        placeholder: "Type the answer",
        feedbackCorrect: "Efficient strategy.",
        feedbackIncorrect: "Try a more efficient form.",
      },
      {
        id: "y6w7q7",
        lessonTag: 2,
        questionText: "Find 10% of 350.",
        answerType: "numeric",
        correctAnswer: "35",
        acceptedAnswers: ["35.0"],
        placeholder: "Type the answer",
        feedbackCorrect: "Strong thinking.",
        feedbackIncorrect: "Use 10% to help.",
      },
      {
        id: "y6w7q8",
        lessonTag: 2,
        questionText: "Find 15% of 60.",
        answerType: "numeric",
        correctAnswer: "9",
        acceptedAnswers: ["9.0"],
        placeholder: "Type the answer",
        feedbackCorrect: "Accurate and efficient.",
        feedbackIncorrect: "Break the problem into parts.",
      },
      {
        id: "y6w7q9",
        lessonTag: 2,
        questionText: "Which is 50% of 96?",
        answerType: "multipleChoice",
        options: ["48", "46", "52"],
        correctAnswer: "48",
        feedbackCorrect: "Efficient strategy.",
        feedbackIncorrect: "Use a fraction equivalent.",
      },
      {
        id: "y6w7q10",
        lessonTag: 2,
        questionText: "A shirt costs $80. It is discounted by 20%. How much is the discount?",
        answerType: "numeric",
        correctAnswer: "16",
        acceptedAnswers: ["16.0"],
        placeholder: "Type the answer",
        feedbackCorrect: "Strong thinking.",
        feedbackIncorrect: "Use 10% to help.",
      },
      {
        id: "y6w7q11",
        lessonTag: 3,
        questionText: "Which is larger: 3/5 or 65%?",
        answerType: "multipleChoice",
        options: ["3/5", "65%", "They are equal"],
        correctAnswer: "65%",
        feedbackCorrect: "Smart form selection.",
        feedbackIncorrect: "Compare the values, not just the symbols.",
      },
      {
        id: "y6w7q12",
        lessonTag: 3,
        questionText: "Find 75% of 40.",
        answerType: "numeric",
        correctAnswer: "30",
        acceptedAnswers: ["30.0"],
        placeholder: "Type a number, fraction, or decimal",
        feedbackCorrect: "Efficient strategy.",
        feedbackIncorrect: "Try a more efficient form.",
      },
      {
        id: "y6w7q13",
        lessonTag: 3,
        questionText: "Which method is MOST efficient for finding 50% of 120?",
        answerType: "multipleChoice",
        options: ["Multiply by 0.5", "Divide by 2", "Convert to fraction over 100"],
        correctAnswer: "Divide by 2",
        feedbackCorrect: "Efficient choice.",
        feedbackIncorrect: "Choose the form that makes the calculation easiest.",
      },
      {
        id: "y6w7q14",
        lessonTag: 3,
        questionText: "Find 0.2 of 90.",
        answerType: "numeric",
        correctAnswer: "18",
        acceptedAnswers: ["18.0"],
        placeholder: "Type a number, fraction, or decimal",
        feedbackCorrect: "Strong number sense.",
        feedbackIncorrect: "Think about the fraction equivalent.",
      },
      {
        id: "y6w7q15",
        lessonTag: 3,
        questionText: "Find 45% of 60.",
        answerType: "numeric",
        correctAnswer: "27",
        acceptedAnswers: ["27.0"],
        placeholder: "Type a number, fraction, or decimal",
        feedbackCorrect: "Accurate and efficient.",
        feedbackIncorrect: "Use 10% to help.",
      },
    ],
  },
  8: {
    weekNumber: 8,
    quizTitle: "Weekly Quiz",
    weeklyFocus: "Mathematical Modelling",
    lesson1Title: "Sales & Discounts — Making Smart Decisions",
    lesson2Title: "Best-Buy & Unit Rate Decisions",
    lesson3Title: "Interpret & Communicate Solutions",
    questions: [
      {
        id: "y6w8q1",
        lessonTag: 1,
        questionText: "A jacket costs $80. It is 25% off. What is the sale price?",
        answerType: "numeric",
        correctAnswer: "60",
        acceptedAnswers: ["60.0", "60.00"],
        placeholder: "Type the answer",
        feedbackCorrect: "Correct — 25% off means 75% of the price remains.",
        feedbackIncorrect: "Find 25% of $80, then subtract it from the original price.",
      },
      {
        id: "y6w8q2",
        lessonTag: 1,
        questionText: "You have $150. You spend 40%. How much money is left?",
        answerType: "numeric",
        correctAnswer: "90",
        acceptedAnswers: ["90.0", "90.00"],
        placeholder: "Type the answer",
        feedbackCorrect: "Correct — 60% of the money remains.",
        feedbackIncorrect: "If 40% is spent, 60% is left.",
      },
      {
        id: "y6w8q3",
        lessonTag: 1,
        questionText: "A student says: “50% off and then another 50% off means the item is free.” Is this correct?",
        answerType: "multipleChoice",
        options: ["Yes", "No"],
        correctAnswer: "No",
        feedbackCorrect: "Correct — the second 50% is taken from the reduced price, not the original price.",
        feedbackIncorrect: "Stacked discounts are applied one after the other.",
      },
      {
        id: "y6w8q4",
        lessonTag: 1,
        questionText: "A $200 item is discounted by 10%, then another 10%. What is the final price?",
        answerType: "numeric",
        correctAnswer: "162",
        placeholder: "Type the answer",
        feedbackCorrect: "Correct — $200 becomes $180, then $162.",
        feedbackIncorrect: "Apply the first 10% discount, then apply the second 10% to the new price.",
      },
      {
        id: "y6w8q5",
        lessonTag: 1,
        questionText: "Which deal gives the cheaper final price?",
        answerType: "multipleChoice",
        options: ["First", "Second", "Same"],
        correctAnswer: "First",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Deal Comparison",
            cards: [
              {
                label: "First",
                productName: "Deal A",
                price: 90,
                quantityLabel: "30% off",
                unitRateLabel: "Final price",
                unitRate: 63,
                hideUnitRateUntilReveal: true,
              },
              {
                label: "Second",
                productName: "Deal B",
                price: 120,
                quantityLabel: "20% off",
                unitRateLabel: "Final price",
                unitRate: 96,
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — First becomes $63, Second becomes $96.",
        feedbackIncorrect: "Compare the final prices, not just the discount percentages.",
      },
      {
        id: "y6w8q6",
        lessonTag: 2,
        questionText: "$24 for 6 items. What is the cost per item?",
        answerType: "numeric",
        correctAnswer: "4",
        acceptedAnswers: ["4.0", "4.00"],
        placeholder: "Type the answer",
        feedbackCorrect: "Correct — $24 divided by 6 items is $4 each.",
        feedbackIncorrect: "Find the cost for 1 item.",
      },
      {
        id: "y6w8q7",
        lessonTag: 2,
        questionText: "Which pack is better value?",
        answerType: "multipleChoice",
        options: ["Pack A", "Pack B", "Same"],
        correctAnswer: "Pack B",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Best Buy",
            cards: [
              {
                label: "Pack A",
                productName: "Snack Pack A",
                price: 45,
                quantityLabel: "9 bars",
                unitRateLabel: "Per bar",
                unitRate: 5,
                hideUnitRateUntilReveal: true,
              },
              {
                label: "Pack B",
                productName: "Snack Pack B",
                price: 64,
                quantityLabel: "16 bars",
                unitRateLabel: "Per bar",
                unitRate: 4,
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — Pack A is $5 per bar, Pack B is $4 per bar.",
        feedbackIncorrect: "Find the cost per bar for each pack.",
      },
      {
        id: "y6w8q8",
        lessonTag: 2,
        questionText: "Which method is best for comparing $36 for 12 items and $48 for 16 items?",
        answerType: "multipleChoice",
        options: ["Divide to find cost per item", "Compare total prices only", "Choose the larger pack"],
        correctAnswer: "Divide to find cost per item",
        feedbackCorrect: "Correct — unit price makes the comparison fair.",
        feedbackIncorrect: "Different quantities must be compared using the same unit.",
      },
      {
        id: "y6w8q9",
        lessonTag: 2,
        questionText: "What is the cost per 100g?",
        answerType: "numeric",
        correctAnswer: "1.2",
        acceptedAnswers: ["1.20"],
        placeholder: "Type the answer",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Unit Pricing",
            cards: [
              {
                label: "Product",
                productName: "Granola",
                price: 9,
                quantityLabel: "750g",
                unitRateLabel: "Per 100g",
                unitRate: 1.2,
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — 750g has 7.5 groups of 100g, and $9 ÷ 7.5 = $1.20.",
        feedbackIncorrect: "Work out how many 100g groups are in 750g, then divide the price by that number.",
      },
      {
        id: "y6w8q10",
        lessonTag: 2,
        questionText: "You need 12 drinks. Which option is cheapest?",
        answerType: "multipleChoice",
        options: ["Pack A", "Pack B", "Same"],
        correctAnswer: "Pack A",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Best Buy",
            cards: [
              {
                label: "Pack A",
                productName: "Sports Drinks A",
                price: 18,
                quantityLabel: "6 drinks",
                unitRateLabel: "Per drink",
                hideUnitRateUntilReveal: true,
              },
              {
                label: "Pack B",
                productName: "Sports Drinks B",
                price: 14,
                quantityLabel: "4 drinks",
                unitRateLabel: "Per drink",
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — two Pack A packs cost $36. Three Pack B packs cost $42.",
        feedbackIncorrect: "Work out how many packs are needed to make 12 drinks, then compare total cost.",
      },
      {
        id: "y6w8q11",
        lessonTag: 3,
        questionText: "What conclusion should you make?",
        answerType: "multipleChoice",
        options: ["First is better", "Second is better", "Same value"],
        correctAnswer: "Same value",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Interpret the Cards",
            cards: [
              {
                label: "First",
                productName: "Battery Pack A",
                price: 48,
                quantityLabel: "8 batteries",
                unitRateLabel: "Per battery",
                unitRate: 6,
                hideUnitRateUntilReveal: true,
              },
              {
                label: "Second",
                productName: "Battery Pack B",
                price: 72,
                quantityLabel: "12 batteries",
                unitRateLabel: "Per battery",
                unitRate: 6,
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — both packs cost $6 per battery.",
        feedbackIncorrect: "Compare cost per battery, not total price.",
      },
      {
        id: "y6w8q12",
        lessonTag: 3,
        questionText: "Why do we compare “per item” when packs have different quantities?",
        answerType: "multipleChoice",
        options: ["It makes the numbers bigger", "It makes the comparison fair", "It avoids division"],
        correctAnswer: "It makes the comparison fair",
        feedbackCorrect: "Correct — unit rates compare the same amount.",
        feedbackIncorrect: "Unit rates help compare different quantities fairly.",
      },
      {
        id: "y6w8q13",
        lessonTag: 3,
        questionText: "Why can total price alone be misleading?",
        answerType: "multipleChoice",
        options: [
          "The packs hold different amounts, so the totals do not show the cost of each item",
          "A bigger total price always means the pack is better value for money",
          "The total price already includes the discount, so there is nothing to compare",
        ],
        correctAnswer: "The packs hold different amounts, so the totals do not show the cost of each item",
        feedbackCorrect: "Correct — total price alone ignores quantity.",
        feedbackIncorrect: "Think about why a larger pack might cost more but still be better value.",
      },
      {
        id: "y6w8q14",
        lessonTag: 3,
        questionText: "Which is better value?",
        answerType: "multipleChoice",
        options: ["First", "Second", "Same"],
        correctAnswer: "First",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Best Buy",
            cards: [
              {
                label: "First",
                productName: "Snack Pack A",
                price: 20,
                quantityLabel: "5 snacks",
                unitRateLabel: "Per snack",
                unitRate: 4,
                hideUnitRateUntilReveal: true,
              },
              {
                label: "Second",
                productName: "Snack Pack B",
                price: 36,
                quantityLabel: "8 snacks",
                unitRateLabel: "Per snack",
                unitRate: 4.5,
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — First is $4 per snack. Second is $4.50 per snack.",
        feedbackIncorrect: "Find the cost per snack for both options.",
      },
      {
        id: "y6w8q15",
        lessonTag: 3,
        questionText: "Which option is better value?",
        answerType: "multipleChoice",
        options: ["Option A", "Option B", "Same"],
        correctAnswer: "Option B",
        visual: {
          kind: "bestBuyCardComparison",
          bestBuy: {
            type: "best_buy_card_comparison",
            title: "Class Pack Decision",
            cards: [
              {
                label: "Option A",
                productName: "Class Pack A",
                price: 48,
                quantityLabel: "4 items per pack",
                unitRateLabel: "Total for 12 items",
                unitRate: 144,
                hideUnitRateUntilReveal: true,
              },
              {
                label: "Option B",
                productName: "Class Pack B",
                price: 54,
                quantityLabel: "6 items per pack",
                unitRateLabel: "Total for 12 items",
                unitRate: 108,
                hideUnitRateUntilReveal: true,
              },
            ],
          },
        },
        feedbackCorrect: "Correct — Option A costs $144, Option B costs $108.",
        feedbackIncorrect: "Work out the total cost needed for 12 items before comparing.",
      },
    ],
  },
  9: {
    weekNumber: 9,
    quizTitle: "Week 9 Quiz",
    weeklyFocus: "Patterns, rules, and sequence prediction",
    lesson1Title: "Explore Number Patterns",
    lesson2Title: "Describe Patterns & Relationships",
    lesson3Title: "Extend & Predict Sequences",
    questions: [
      {
        id: "y6w9q1",
        lessonTag: 1,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "20",
        acceptedAnswers: ["20.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Explore the Pattern",
            terms: ["4", "8", "12", "16", "?"],
            arrowLabels: ["+4", "+4", "+4", null],
          },
        },
        feedbackCorrect: "Correct — the pattern adds 4 each time.",
        feedbackIncorrect: "Look at the difference between each pair of numbers.",
      },
      {
        id: "y6w9q2",
        lessonTag: 1,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "19",
        acceptedAnswers: ["19.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Explore the Pattern",
            terms: ["7", "10", "13", "16", "?"],
            arrowLabels: ["+3", "+3", "+3", null],
          },
        },
        feedbackCorrect: "Correct — the pattern adds 3 each time.",
        feedbackIncorrect: "Look at the difference between each pair of numbers.",
      },
      {
        id: "y6w9q3",
        lessonTag: 1,
        questionText: "What is happening?",
        answerType: "multipleChoice",
        options: ["Add 5", "Double each time", "Add 10"],
        correctAnswer: "Double each time",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Explore the Pattern",
            terms: ["5", "10", "20", "40"],
            arrowLabels: [null, null, null],
          },
        },
        feedbackCorrect: "Correct — each term doubles.",
        feedbackIncorrect: "Try multiplying instead of adding.",
      },
      {
        id: "y6w9q4",
        lessonTag: 1,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "15",
        acceptedAnswers: ["15.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Explore the Pattern",
            terms: ["3", "6", "9", "12", "?"],
            arrowLabels: ["+3", "+3", "+3", null],
          },
        },
        feedbackCorrect: "Correct — the pattern adds 3 each time.",
        feedbackIncorrect: "Look at the difference between each pair of numbers.",
      },
      {
        id: "y6w9q5",
        lessonTag: 1,
        questionText: "What pattern is this?",
        answerType: "multipleChoice",
        options: ["Square numbers", "Add 3", "Double"],
        correctAnswer: "Square numbers",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Explore the Pattern",
            terms: ["1", "4", "9", "16"],
            arrowLabels: [null, null, null],
          },
        },
        feedbackCorrect: "Correct — these are square numbers.",
        feedbackIncorrect: "Think 1×1, 2×2, 3×3, 4×4.",
      },
      {
        id: "y6w9q6",
        lessonTag: 2,
        questionText: "What is the rule?",
        answerType: "multipleChoice",
        options: ["+4 each time", "+5 each time", "×2"],
        correctAnswer: "+4 each time",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Describe the Rule",
            terms: ["3", "7", "11", "15"],
            arrowLabels: [null, null, null],
          },
        },
        feedbackCorrect: "Correct — each term increases by 4.",
        feedbackIncorrect: "Check the difference from one term to the next.",
      },
      {
        id: "y6w9q7",
        lessonTag: 2,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "48",
        acceptedAnswers: ["48.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Describe the Rule",
            terms: ["6", "12", "24", "?"],
            arrowLabels: ["×2", "×2", null],
          },
        },
        feedbackCorrect: "Correct — the pattern doubles each time.",
        feedbackIncorrect: "Try multiplying rather than adding.",
      },
      {
        id: "y6w9q8",
        lessonTag: 2,
        questionText: "Which rule works?",
        answerType: "multipleChoice",
        options: ["+6", "×2 + 1", "×3"],
        correctAnswer: "×2 + 1",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Describe the Rule",
            terms: ["5", "11", "23", "47"],
            arrowLabels: [null, null, null],
          },
        },
        feedbackCorrect: "Correct — double the term, then add 1.",
        feedbackIncorrect: "Test the rule on more than one step.",
      },
      {
        id: "y6w9q9",
        lessonTag: 2,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "-2",
        acceptedAnswers: ["-2.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Describe the Rule",
            terms: ["10", "7", "4", "1", "?"],
            arrowLabels: ["−3", "−3", "−3", null],
          },
        },
        feedbackCorrect: "Correct — the pattern subtracts 3 each time.",
        feedbackIncorrect: "Look at how the sequence changes each step.",
      },
      {
        id: "y6w9q10",
        lessonTag: 2,
        questionText: "Which rule describes this?",
        answerType: "multipleChoice",
        options: ["×2 + 1", "+3", "×3"],
        correctAnswer: "×2 + 1",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Describe the Rule",
            terms: ["2", "5", "11", "23"],
            arrowLabels: [null, null, null],
          },
        },
        feedbackCorrect: "Correct — each term is doubled, then 1 is added.",
        feedbackIncorrect: "Test the rule on more than one step.",
      },
      {
        id: "y6w9q11",
        lessonTag: 3,
        questionText: "Find the next two numbers.",
        answerType: "numeric",
        correctAnswer: "17, 20",
        acceptedAnswers: ["17,20", "17 20", "17 and 20"],
        placeholder: "Type both numbers",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Extend and Predict",
            terms: ["8", "11", "14", "?", "?"],
            arrowLabels: ["+3", "+3", "+3", null],
          },
        },
        feedbackCorrect: "Correct — add 3 each time.",
        feedbackIncorrect: "Look at the difference, then extend it twice.",
      },
      {
        id: "y6w9q12",
        lessonTag: 3,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "21",
        acceptedAnswers: ["21.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Extend and Predict",
            terms: ["1", "3", "6", "10", "15", "?"],
            arrowLabels: ["+2", "+3", "+4", "+5", null],
          },
        },
        feedbackCorrect: "Correct — the jumps increase by 1 each time.",
        feedbackIncorrect: "Check if the pattern changes.",
      },
      {
        id: "y6w9q13",
        lessonTag: 3,
        questionText: "What is the missing first number?",
        answerType: "numeric",
        correctAnswer: "35",
        acceptedAnswers: ["35.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "reversePatternCard",
          reversePattern: {
            type: "reverse_pattern_card",
            title: "Work Backwards",
            terms: ["?", "30", "25", "20", "15"],
          },
        },
        feedbackCorrect: "Correct — work backwards by adding 5.",
        feedbackIncorrect: "Work backwards.",
      },
      {
        id: "y6w9q14",
        lessonTag: 3,
        questionText: "What is the 8th term?",
        answerType: "numeric",
        correctAnswer: "33",
        acceptedAnswers: ["33.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "termPredictorCard",
          termPredictor: {
            type: "term_predictor_card",
            title: "Term Predictor",
            start: "5",
            rule: "Add 4 each time",
            target: "8th term",
          },
        },
        feedbackCorrect: "Correct — the first term is 5, so there are 7 jumps of +4.",
        feedbackIncorrect: "The first term already counts as term 1.",
      },
      {
        id: "y6w9q15",
        lessonTag: 3,
        questionText: "What is the next number?",
        answerType: "numeric",
        correctAnswer: "162",
        acceptedAnswers: ["162.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "patternSequenceStrip",
          patternSequence: {
            type: "pattern_sequence_strip",
            title: "Extend and Predict",
            terms: ["2", "6", "18", "54", "?"],
            arrowLabels: ["×3", "×3", "×3", null],
          },
        },
        feedbackCorrect: "Correct — multiply by 3 each time.",
        feedbackIncorrect: "Try multiplying.",
      },
    ],
  },
  11: {
    weekNumber: 11,
    quizTitle: "Weekly Quiz",
    weeklyFocus: "Apply order of operations, solve equations, and interpret coordinates across all four quadrants.",
    lesson1Title: "Evaluate Expressions",
    lesson2Title: "Solve Simple Equations",
    lesson3Title: "Coordinates & Movement (4 Quadrants)",
    questions: [
      {
        id: "y6w11q1",
        lessonTag: 1,
        questionText: "18 − 6 ÷ 2 = ?",
        answerType: "multipleChoice",
        options: ["6", "15", "12"],
        correctAnswer: "15",
        visual: {
          kind: "expressionFlow",
          expressionFlow: {
            type: "expression_flow",
            title: "Order of Operations",
            cards: [
              {
                tokens: ["18", "−", "6", "÷", "2"],
                highlightRange: [2, 4],
                result: "18 − 3",
              },
            ],
            priorityChips: [
              { label: "Brackets", tone: "gold" },
              { label: "× ÷", tone: "blue" },
              { label: "+ −", tone: "green" },
            ],
          },
        },
        feedbackCorrect: "Correct — divide first, then subtract.",
        feedbackIncorrect: "Follow the order: brackets, × ÷, + −",
      },
      {
        id: "y6w11q2",
        lessonTag: 1,
        questionText: "Which do you solve first?",
        answerType: "multipleChoice",
        options: ["Addition", "Multiplication", "Both"],
        correctAnswer: "Multiplication",
        visual: {
          kind: "expressionFlow",
          expressionFlow: {
            type: "expression_flow",
            title: "First Step",
            cards: [
              {
                tokens: ["24", "+", "4", "×", "3"],
                highlightRange: [2, 4],
              },
            ],
          },
        },
        feedbackCorrect: "Correct — multiplication has priority.",
        feedbackIncorrect: "Look for the operation with higher priority.",
      },
      {
        id: "y6w11q3",
        lessonTag: 1,
        questionText: "20 − (4 × 3) = ?",
        answerType: "multipleChoice",
        options: ["8", "12", "16"],
        correctAnswer: "8",
        visual: {
          kind: "expressionFlow",
          expressionFlow: {
            type: "expression_flow",
            title: "Brackets First",
            cards: [
              {
                tokens: ["20", "−", "(", "4", "×", "3", ")"],
                highlightRange: [2, 6],
                result: "20 − 12",
              },
            ],
          },
        },
        feedbackCorrect: "Correct — solve inside the brackets first.",
        feedbackIncorrect: "Brackets come before every other operation.",
      },
      {
        id: "y6w11q4",
        lessonTag: 1,
        questionText: "18 ÷ 3 × 2 = ?",
        answerType: "numeric",
        correctAnswer: "12",
        acceptedAnswers: ["12.0"],
        placeholder: "Type the answer",
        visual: {
          kind: "expressionFlow",
          expressionFlow: {
            type: "expression_flow",
            title: "Left to Right",
            cards: [
              {
                tokens: ["18", "÷", "3", "×", "2"],
                highlightRanges: [
                  [0, 2],
                  [0, 4],
                ],
                directionCue: "left-to-right",
                result: "6 × 2",
              },
            ],
          },
        },
        feedbackCorrect: "Correct — for ÷ and ×, work left to right.",
        feedbackIncorrect: "Same-priority operations go left to right.",
      },
      {
        id: "y6w11q5",
        lessonTag: 1,
        questionText: "30 − 6 × 3 + 4 = ?",
        answerType: "multipleChoice",
        options: ["12", "16", "18"],
        correctAnswer: "16",
        visual: {
          kind: "expressionFlow",
          expressionFlow: {
            type: "expression_flow",
            title: "Multi-step",
            cards: [
              {
                tokens: ["30", "−", "6", "×", "3", "+", "4"],
                highlightRange: [2, 4],
                result: "30 − 18 + 4",
              },
            ],
          },
        },
        feedbackCorrect: "Correct — multiply first, then work left to right.",
        feedbackIncorrect: "Do the multiplication before adding or subtracting.",
      },
      {
        id: "y6w11q6",
        lessonTag: 2,
        questionText: "Solve the equation. What is x?",
        answerType: "numeric",
        correctAnswer: "12",
        acceptedAnswers: ["12.0"],
        placeholder: "Type x",
        visual: {
          kind: "balanceEquationCard",
          balanceEquation: {
            type: "balance_equation_card",
            title: "Balance the Equation",
            left: "x + 7",
            right: "19",
            unknownSymbol: "x",
          },
        },
        feedbackCorrect: "Correct — subtract 7 from 19.",
        feedbackIncorrect: "Undo the operation to find x.",
      },
      {
        id: "y6w11q7",
        lessonTag: 2,
        questionText: "Solve the equation. What is x?",
        answerType: "multipleChoice",
        options: ["6", "8", "12"],
        correctAnswer: "8",
        visual: {
          kind: "balanceEquationCard",
          balanceEquation: {
            type: "balance_equation_card",
            title: "Balance the Equation",
            left: "4x",
            right: "32",
            unknownSymbol: "x",
          },
        },
        feedbackCorrect: "Correct — divide 32 by 4.",
        feedbackIncorrect: "4x means 4 × x.",
      },
      {
        id: "y6w11q8",
        lessonTag: 2,
        questionText: "Solve the equation. What is x?",
        answerType: "multipleChoice",
        options: ["11", "30", "25"],
        correctAnswer: "30",
        visual: {
          kind: "balanceEquationCard",
          balanceEquation: {
            type: "balance_equation_card",
            title: "Balance the Equation",
            left: "x ÷ 5",
            right: "6",
            unknownSymbol: "x",
          },
        },
        feedbackCorrect: "Correct — undo ÷5 by multiplying by 5.",
        feedbackIncorrect: "Use the inverse operation.",
      },
      {
        id: "y6w11q9",
        lessonTag: 2,
        questionText: "Solve the equation. What is x?",
        answerType: "numeric",
        correctAnswer: "7",
        acceptedAnswers: ["7.0"],
        placeholder: "Type x",
        visual: {
          kind: "balanceEquationCard",
          balanceEquation: {
            type: "balance_equation_card",
            title: "Two-step Equation",
            left: "2x + 4",
            right: "18",
            unknownSymbol: "x",
          },
        },
        feedbackCorrect: "Correct — subtract 4, then divide by 2.",
        feedbackIncorrect: "Undo the outside operation first.",
      },
      {
        id: "y6w11q10",
        lessonTag: 2,
        questionText: "Solve the bracket equation. What is x?",
        answerType: "multipleChoice",
        options: ["5", "6", "7"],
        correctAnswer: "5",
        visual: {
          kind: "bracketEquationCard",
          bracketEquation: {
            type: "bracket_equation_card",
            title: "Bracket Equation",
            left: "3 × (x + 2)",
            right: "21",
            bracketGroup: "x + 2",
            outsideFactor: "×3",
          },
        },
        feedbackCorrect: "Correct — undo ×3 first, then solve inside the brackets.",
        feedbackIncorrect: "Work backwards from the outside operation.",
      },
      {
        id: "y6w11q11",
        lessonTag: 3,
        questionText: "Which coordinate is in Quadrant III?",
        answerType: "multipleChoice",
        options: ["(3, 2)", "(-4, -1)", "(2, -3)"],
        correctAnswer: "(-4, -1)",
        visual: {
          kind: "cartesianGrid",
          cartesianGrid: {
            type: "cartesian_grid",
            title: "Quadrant Check",
            xMin: -5,
            xMax: 5,
            yMin: -5,
            yMax: 5,
            points: [
              { x: 3, y: 2, label: "A" },
              { x: -4, y: -1, label: "B" },
              { x: 2, y: -3, label: "C" },
            ],
            subtitle: "Quadrant III is left and down.",
          },
        },
        feedbackCorrect: "Correct — both values are negative in Quadrant III.",
        feedbackIncorrect: "Look for negative x and negative y.",
      },
      {
        id: "y6w11q12",
        lessonTag: 3,
        questionText: "Which coordinate lies on the x-axis?",
        answerType: "multipleChoice",
        options: ["(0, 5)", "(3, 0)", "(2, 2)"],
        correctAnswer: "(3, 0)",
        visual: {
          kind: "cartesianGrid",
          cartesianGrid: {
            type: "cartesian_grid",
            title: "Axis Check",
            xMin: -5,
            xMax: 5,
            yMin: -5,
            yMax: 5,
            points: [
              { x: 0, y: 5, label: "A" },
              { x: 3, y: 0, label: "B" },
              { x: 2, y: 2, label: "C" },
            ],
            subtitle: "Points on the x-axis have y = 0.",
          },
        },
        feedbackCorrect: "Correct — points on the x-axis have y = 0.",
        feedbackIncorrect: "Check which point sits on the horizontal axis.",
      },
      {
        id: "y6w11q13",
        lessonTag: 3,
        questionText: "Point (2, 3) moves to (5, 3). What changed?",
        answerType: "multipleChoice",
        options: ["x changed", "y changed", "both changed"],
        correctAnswer: "x changed",
        visual: {
          kind: "cartesianGrid",
          cartesianGrid: {
            type: "cartesian_grid",
            title: "Movement",
            xMin: -5,
            xMax: 5,
            yMin: -5,
            yMax: 5,
            points: [
              { x: 2, y: 3, label: "A" },
              { x: 5, y: 3, label: "B" },
            ],
            connectPoints: true,
            movementArrow: true,
            subtitle: "Same y means horizontal movement.",
          },
        },
        feedbackCorrect: "Correct — the y-value stayed the same.",
        feedbackIncorrect: "Same y means only x changed.",
      },
      {
        id: "y6w11q14",
        lessonTag: 3,
        questionText: "Point (-2, 1) moves down 4. New coordinate?",
        answerType: "multipleChoice",
        options: ["(-2, -3)", "(-6, 1)", "(-2, 5)"],
        correctAnswer: "(-2, -3)",
        visual: {
          kind: "cartesianGrid",
          cartesianGrid: {
            type: "cartesian_grid",
            title: "Movement",
            xMin: -5,
            xMax: 5,
            yMin: -5,
            yMax: 5,
            points: [{ x: -2, y: 1, label: "A" }],
            subtitle: "Moving down changes y only.",
          },
        },
        feedbackCorrect: "Correct — down 4 means subtract 4 from y.",
        feedbackIncorrect: "x stays the same for a vertical move.",
      },
      {
        id: "y6w11q15",
        lessonTag: 3,
        questionText: "Point (3, -2) moves left 5 and up 3. New coordinate?",
        answerType: "multipleChoice",
        options: ["(-2, 1)", "(8, 1)", "(-2, -5)"],
        correctAnswer: "(-2, 1)",
        visual: {
          kind: "cartesianGrid",
          cartesianGrid: {
            type: "cartesian_grid",
            title: "Movement Challenge",
            xMin: -5,
            xMax: 5,
            yMin: -5,
            yMax: 5,
            points: [{ x: 3, y: -2, label: "A" }],
            subtitle: "Left changes x. Up changes y.",
          },
        },
        feedbackCorrect: "Correct — left 5 changes x, then up 3 changes y.",
        feedbackIncorrect: "Apply each movement one step at a time.",
      },
    ],
  },
};

function consolidationNumeric(
  id: string,
  lessonTag: 1 | 2 | 3,
  questionText: string,
  correctAnswer: string
): Year6WeeklyQuizQuestion {
  return {
    id,
    lessonTag,
    questionText,
    answerType: "numeric",
    correctAnswer,
    placeholder: "Type the answer",
    feedbackCorrect: "Correct.",
    feedbackIncorrect: "Check the values and try again.",
  };
}

function consolidationMcq(
  id: string,
  lessonTag: 1 | 2 | 3,
  questionText: string,
  options: string[],
  correctAnswer: string,
  visual?: Year6WeeklyQuizVisual
): Year6WeeklyQuizQuestion {
  return {
    id,
    lessonTag,
    questionText,
    answerType: "multipleChoice",
    options,
    correctAnswer,
    visual,
    feedbackCorrect: "Correct.",
    feedbackIncorrect: "Compare each option carefully.",
  };
}

function coordinateVisual(points: Array<{ x: number; y: number; label: string }>): Year6WeeklyQuizVisual {
  return {
    kind: "cartesianGrid",
    cartesianGrid: {
      type: "cartesian_grid",
      title: "Coordinate Grid",
      xMin: -6,
      xMax: 6,
      yMin: -6,
      yMax: 6,
      points,
    },
  };
}

const year6NumberOnlyQuizWeeks: Record<number, Year6WeeklyQuizWeek> = {
  9: {
    weekNumber: 9,
    quizTitle: "Week 9 Quiz — Review: Fractions, Decimals & Percentages",
    weeklyFocus: "Compare rational numbers, find parts of quantities, and estimate results",
    lesson1Title: "Review: Compare Fractions and Decimals",
    lesson2Title: "Review: Percentages of Quantities",
    lesson3Title: "Review: Estimate and Check",
    questions: [
      consolidationNumeric("y6w9nq1", 1, "Enter the larger decimal: 0.62 or 0.602.", "0.62"),
      consolidationMcq("y6w9nq2", 1, "Which fraction is greatest?", ["5/8", "2/3", "3/5"], "2/3"),
      consolidationNumeric("y6w9nq3", 1, "Write 3/5 as a decimal.", "0.6"),
      consolidationMcq("y6w9nq4", 1, "Which value is smallest?", ["0.7", "3/4", "2/3"], "2/3"),
      consolidationMcq("y6w9nq5", 1, "Which order is correct from least to greatest?", ["0.45, 1/2, 0.55", "1/2, 0.45, 0.55", "0.55, 1/2, 0.45"], "0.45, 1/2, 0.55"),
      consolidationNumeric("y6w9nq6", 2, "Find 25% of 180.", "45"),
      consolidationNumeric("y6w9nq7", 2, "Find 3/8 of 160.", "60"),
      consolidationNumeric("y6w9nq8", 2, "Find 0.4 of 250.", "100"),
      consolidationNumeric("y6w9nq9", 2, "Find 15% of 320.", "48"),
      consolidationMcq("y6w9nq10", 2, "Which form is most efficient for finding 12.5% of 96?", ["1/8", "1/4", "1/10"], "1/8"),
      consolidationMcq("y6w9nq11", 3, "Which is the best estimate for 19.8 + 31.2?", ["50", "40", "60"], "50"),
      consolidationMcq("y6w9nq12", 3, "Which is the best estimate for 48% of 198?", ["100", "50", "150"], "100"),
      consolidationNumeric("y6w9nq13", 3, "Estimate 6.02 × 49 using 6 × 50.", "300"),
      consolidationMcq("y6w9nq14", 3, "Is 4.83 + 7.19 = 120.2 reasonable?", ["No, the sum is about 12", "Yes, the sum is about 120", "No, the sum is below 5"], "No, the sum is about 12"),
      consolidationMcq("y6w9nq15", 3, "Which result is reasonable for 72.4 − 28.7?", ["43.7", "101.1", "4.37"], "43.7"),
    ],
  },
  10: {
    weekNumber: 10,
    quizTitle: "Week 10 Quiz — Review: Integers, then Coordinates",
    weeklyFocus: "Order integers, interpret signed contexts, and use four-quadrant coordinates",
    lesson1Title: "Review: Order Integers",
    lesson2Title: "Review: Integers in Context",
    lesson3Title: "Coordinates & Movement",
    questions: [
      consolidationMcq("y6w10nq1", 1, "Which integer is smallest?", ["-9", "-4", "0", "6"], "-9"),
      consolidationMcq("y6w10nq2", 1, "Which order is correct from least to greatest?", ["-7, -2, 1, 5", "-2, -7, 1, 5", "5, 1, -2, -7"], "-7, -2, 1, 5"),
      consolidationNumeric("y6w10nq3", 1, "Enter the integer halfway between -8 and 2.", "-3"),
      consolidationMcq("y6w10nq4", 1, "Which integer is closest to zero?", ["-6", "4", "-2", "5"], "-2"),
      consolidationNumeric("y6w10nq5", 1, "Enter the integer 7 less than 3.", "-4"),
      consolidationNumeric("y6w10nq6", 2, "The temperature is 4°C and falls 9°C. Enter the new temperature.", "-5"),
      consolidationNumeric("y6w10nq7", 2, "A diver is at -18 m and rises 7 m. Enter the diver's new position in metres.", "-11"),
      consolidationNumeric("y6w10nq8", 2, "An account balance is -$35. A $50 deposit is made. Enter the new balance.", "15"),
      consolidationNumeric("y6w10nq9", 2, "A lift moves from level -3 to level 5. How many levels does it move?", "8"),
      consolidationMcq("y6w10nq10", 2, "Which situation represents -12?", ["12 m below sea level", "12 m above sea level", "A gain of $12"], "12 m below sea level"),
      consolidationMcq("y6w10nq11", 3, "Which coordinate is shown at point A?", ["(-4, 3)", "(4, -3)", "(-3, 4)"], "(-4, 3)", coordinateVisual([{ x: -4, y: 3, label: "A" }])),
      consolidationMcq("y6w10nq12", 3, "Which point lies in Quadrant IV?", ["A", "B", "C"], "B", coordinateVisual([{ x: -3, y: 2, label: "A" }, { x: 4, y: -2, label: "B" }, { x: -2, y: -4, label: "C" }])),
      consolidationMcq("y6w10nq13", 3, "Point A moves right 5 units. Which coordinate is its new position?", ["(3, 1)", "(-2, 6)", "(-7, 1)"], "(3, 1)", coordinateVisual([{ x: -2, y: 1, label: "A" }])),
      consolidationMcq("y6w10nq14", 3, "Which coordinate lies on the y-axis?", ["(0, -5)", "(-5, 0)", "(2, -5)"], "(0, -5)", coordinateVisual([{ x: 0, y: -5, label: "A" }, { x: -5, y: 0, label: "B" }, { x: 2, y: -5, label: "C" }])),
      consolidationMcq("y6w10nq15", 3, "Point A moves down 4 and left 2. Which coordinate is its new position?", ["(1, -2)", "(5, 6)", "(1, 6)"], "(1, -2)", coordinateVisual([{ x: 3, y: 2, label: "A" }])),
    ],
  },
  11: {
    weekNumber: 11,
    quizTitle: "Week 11 Quiz — Review: Financial Decisions",
    weeklyFocus: "Calculate discounts, compare unit rates, and justify financial decisions",
    lesson1Title: "Review: Discount Decisions",
    lesson2Title: "Review: Unit Rates & Best Buys",
    lesson3Title: "Review: Justify a Financial Decision",
    questions: [
      consolidationNumeric("y6w11nq1", 1, "A $160 item is 25% off. Enter the sale price.", "120"),
      consolidationNumeric("y6w11nq2", 1, "A $90 item is 20% off. Enter the discount amount.", "18"),
      consolidationNumeric("y6w11nq3", 1, "A $240 item is reduced by 25%. Enter the sale price.", "180"),
      consolidationMcq("y6w11nq4", 1, "Which discount saves more on a $200 item?", ["20% off", "$35 off", "They save the same"], "20% off"),
      consolidationNumeric("y6w11nq5", 1, "A $100 item is reduced by 20%, then 10%. Enter the final price.", "72"),
      consolidationNumeric("y6w11nq6", 2, "$42 buys 6 notebooks. Enter the cost per notebook.", "7"),
      consolidationNumeric("y6w11nq7", 2, "$18 buys 750 g. Enter the cost per 250 g.", "6"),
      consolidationMcq("y6w11nq8", 2, "Which is better value?", ["8 items for $28", "12 items for $39", "Same value"], "12 items for $39"),
      consolidationNumeric("y6w11nq9", 2, "A car travels 360 km in 4 hours. Enter the kilometres per hour.", "90"),
      consolidationMcq("y6w11nq10", 2, "Which comparison is fairest for different pack sizes?", ["Cost per item", "Total price", "Package height"], "Cost per item"),
      consolidationNumeric("y6w11nq11", 3, "A $900 budget pays $525 and $168. Enter the amount remaining.", "207"),
      consolidationNumeric("y6w11nq12", 3, "Thirty tickets cost $14 each. Enter the total ticket cost.", "420"),
      consolidationMcq("y6w11nq13", 3, "A plan costs $612 from a $600 budget. Which conclusion is correct?", ["The plan is $12 over budget", "The plan leaves $12", "The plan is exactly on budget"], "The plan is $12 over budget"),
      consolidationMcq("y6w11nq14", 3, "Option A costs $4 each. Option B costs $4.50 each. Which should be chosen on price alone?", ["Option A", "Option B", "Either costs the same"], "Option A"),
      consolidationNumeric("y6w11nq15", 3, "A $480 budget must keep $75 in reserve. Enter the most that can be spent.", "405"),
    ],
  },
  12: {
    weekNumber: 12,
    quizTitle: "Week 12 Quiz — Number Mastery",
    weeklyFocus: "Apply and integrate the complete Year 6 Number curriculum",
    lesson1Title: "Mixed Operations Challenge",
    lesson2Title: "Real-World Modelling Project",
    lesson3Title: "Final Review & Readiness",
    questions: [
      consolidationNumeric("y6w12nq1", 1, "Calculate 18.75 + 6.408.", "25.158"),
      consolidationNumeric("y6w12nq2", 1, "Calculate 5/6 − 1/4. Enter the numerator over 12.", "7"),
      consolidationNumeric("y6w12nq3", 1, "Find 35% of 260.", "91"),
      consolidationNumeric("y6w12nq4", 1, "Calculate 0.084 × 1000.", "84"),
      consolidationNumeric("y6w12nq5", 1, "The temperature is -7°C and rises 13°C. Enter the new temperature.", "6"),
      consolidationNumeric("y6w12nq6", 2, "A $750 budget pays for 18 tickets at $27 each. Enter the amount remaining.", "264"),
      consolidationNumeric("y6w12nq7", 2, "A $320 item is discounted by 25%. Enter the sale price.", "240"),
      consolidationMcq("y6w12nq8", 2, "Which pack is better value?", ["15 items for $48", "20 items for $62", "Same value"], "20 items for $62"),
      consolidationNumeric("y6w12nq9", 2, "A trip costs $684 for 24 students. Enter the cost per student.", "28.5"),
      consolidationMcq("y6w12nq10", 2, "A result of $9 for 30% of $300 is:", ["Unreasonable; it should be $90", "Reasonable", "Unreasonable; it should be $900"], "Unreasonable; it should be $90"),
      consolidationMcq("y6w12nq11", 3, "Which number is prime?", ["51", "53", "57", "63"], "53"),
      consolidationMcq("y6w12nq12", 3, "Which order is correct from least to greatest?", ["-4, -1, 0, 3", "-1, -4, 0, 3", "3, 0, -1, -4"], "-4, -1, 0, 3"),
      consolidationMcq("y6w12nq13", 3, "Which fraction is greatest?", ["5/6", "7/9", "4/5"], "5/6"),
      consolidationMcq("y6w12nq14", 3, "Which coordinate is shown at point P?", ["(-3, -4)", "(3, 4)", "(-4, -3)"], "(-3, -4)", coordinateVisual([{ x: -3, y: -4, label: "P" }])),
      consolidationMcq("y6w12nq15", 3, "Which estimate is best for 39.7% of 503?", ["200", "20", "2,000"], "200"),
    ],
  },
};

// Without a placeholder the quiz screen says "Type the integer", even for answers like 8.495 or 28.5.
function answerPlaceholder(question: Year6WeeklyQuizQuestion): string | undefined {
  if (question.answerType !== "numeric" || question.placeholder || question.inputType || question.correctAnswer.includes("/")) return question.placeholder;
  if (question.correctAnswer.includes(".")) return "Type the decimal";
  return question.correctAnswer.startsWith("-") ? "Type the integer" : "Type the number";
}

export function getYear6WeeklyQuiz(weekNumber: number): Year6WeeklyQuizWeek | null {
  const quiz = year6NumberOnlyQuizWeeks[weekNumber] ?? year6WeeklyQuizWeeks[weekNumber] ?? null;
  if (!quiz) return null;
  validateYear6WeeklyQuizWeek(quiz);
  // Most choices are written with the answer first, so the week's answers are spread across the
  // positions (choices whose order means something are left alone).
  const choices = balanceChoices(
    quiz.questions.map((question) => (question.answerType === "multipleChoice" && question.options ? { options: question.options, answer: question.correctAnswer } : null)),
    weekNumber,
  );
  return {
    ...quiz,
    questions: quiz.questions.map((question, index) => ({ ...question, ...(choices[index] ? { options: choices[index] } : {}), placeholder: answerPlaceholder(question) })),
  };
}
