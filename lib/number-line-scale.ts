/** The most numbered marks a whole-number line draws; more and the labels run into each other. */
export const MAX_NUMBER_LINE_LABEL_GAPS = 20;

/**
 * The gap between numbered marks on a number line: a 1-2-5 step that gives no more than 20 gaps,
 * so the labels never overlap (0 to 100,000 is marked every 10,000; 10,000 to 100,000 every 5,000).
 */
export function niceStep(span: number): number {
  if (span <= 1) return 0.1;
  if (span <= 2) return 0.2;
  if (span <= 5) return 0.5;
  if (span <= 10) return 1;
  if (span <= 20) return 2;
  if (span <= 50) return 5;
  if (span <= 100) return 10;
  if (span <= 200) return 20;
  if (span <= 500) return 50;
  if (span <= 1000) return 100;
  const base = Math.pow(10, Math.floor(Math.log10(span)) - 1);
  return [1, 2, 5, 10].map((k) => k * base).find((step) => span / step <= MAX_NUMBER_LINE_LABEL_GAPS) ?? 10 * base;
}
