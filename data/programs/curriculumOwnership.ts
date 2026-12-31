export const NUMBER_NEXUS_ALGEBRA_MAX_LEVEL = 2;
export const PATTERN_PEAKS_ALGEBRA_MIN_LEVEL = 3;

export const NUMBER_NEXUS_CROSS_STRAND_CODES = ["AC9M3M06"] as const;

export const PATTERN_PEAKS_RELOCATION_LESSON_IDS = {
  // Level 3 Number lessons carry no algebra codes now: its algebra is taught in Pattern Peaks itself.
  3: [],
  4: [],
  5: [],
  // Level 6 Number lessons carry no algebra codes either (checked by qa:number-nexus-curriculum).
  6: [],
} as const;

export function ownsAlgebraInNumberNexus(level: number): boolean {
  return level <= NUMBER_NEXUS_ALGEBRA_MAX_LEVEL;
}

export function curriculumRealmFor(code: string, level: number): "Number Nexus" | "Pattern Peaks" | "Other" {
  if (NUMBER_NEXUS_CROSS_STRAND_CODES.some((ownedCode) => ownedCode === code)) return "Number Nexus";
  if (/^AC9M(?:F|[1-6])N\d{2}$/.test(code)) return "Number Nexus";
  if (/^AC9M(?:F|[1-6])A\d{2}$/.test(code)) {
    return ownsAlgebraInNumberNexus(level) ? "Number Nexus" : "Pattern Peaks";
  }
  return "Other";
}
