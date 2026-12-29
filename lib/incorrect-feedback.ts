type IncorrectFeedbackSpeechInput = {
  prompt?: string | null;
  studentAnswer?: string | null;
  correctAnswer?: string | null;
  explanation?: string | null;
};

/** Answers are written to stand alone ("The 6th"); inside a sentence a leading "The" or "About" reads lower case. */
export const answerInSentence = (answer: string) => answer.replace(/^(The|About) /, (word) => word.toLowerCase());

export function buildIncorrectFeedbackSpeech({
  prompt,
  studentAnswer,
  correctAnswer,
  explanation,
}: IncorrectFeedbackSpeechInput) {
  return [
    prompt?.trim() ? `Question. ${prompt.trim()}` : null,
    "Not quite.",
    studentAnswer?.trim() ? `Your answer was ${answerInSentence(studentAnswer.trim())}.` : null,
    correctAnswer?.trim() ? `The correct answer is ${answerInSentence(correctAnswer.trim())}.` : null,
    explanation?.trim() || null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" ");
}
