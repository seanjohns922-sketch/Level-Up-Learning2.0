// Marking for "write the fact family" tasks, shared by the typed boxes and the drag-built frames.

/** A sentence with its spaces gone and its signs made one way: "16+12=28", "3×4=12". */
export function normalizeFactSentence(sentence: string) {
  return sentence
    .replace(/\s+/g, "")
    .replace(/\*/g, "×")
    .replace(/x/gi, "×")
    .replace(/\//g, "÷")
    .toLowerCase();
}

/** Whether each sentence matches its own answer: every given sentence right, and every answer used once. */
export function factFamilyResults(sentences: string[], answers: string[]) {
  const remaining = answers.map(normalizeFactSentence);
  const results = sentences.map((sentence) => {
    const index = remaining.indexOf(normalizeFactSentence(sentence));
    if (index < 0) return false;
    remaining.splice(index, 1);
    return true;
  });
  return { results, allRight: results.every(Boolean) && remaining.length === 0 };
}

export const factFamilyMatches = (sentences: string[], answers: string[]) => factFamilyResults(sentences, answers).allRight;
