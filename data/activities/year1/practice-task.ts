export type Difficulty = "easy" | "medium" | "hard";

// Chance Hollow apparatus drawn above an mcq prompt so a probability question
// shows the real tool it is about (a spinner, coin, die, bag of counters) or a
// likelihood scale, instead of being text-only.
/** A single tool a Chance Hollow picture can draw. */
export type ChanceToolVisual =
  | { type: "spinner"; wedges: string[] } // each entry is one equal wedge colour
  | { type: "coin"; face?: "heads" | "tails" }
  | { type: "die"; face: number };
export type ChanceVisual =
  | ChanceToolVisual
  | { type: "toolPair"; tools: [ChanceToolVisual, ChanceToolVisual] } // two tools used together
  | { type: "dicePair"; left: number; right: number }
  | { type: "diceGrid"; mode: "sum" | "difference"; highlight: number }
  | { type: "bag"; counters: string[] } // each entry is one counter colour
  | { type: "frequency"; labels: string[]; counts: number[]; total: number; totalLabel?: string }
  | { type: "expectedObserved"; expected: number; observed: number; total: number; eventLabel?: string; /** Leave off the "Chance variation: −2" line (a Level 6 quiz asks for the gap or its cause). */ hideVariation?: boolean }
  | { type: "convergence"; expected: number; samples: { trials: number; value: number }[]; eventLabel?: string }
  | { type: "scale"; highlight?: "certain" | "likely" | "even" | "unlikely" | "impossible"; value?: number };
export type StarpathShape = "circle" | "oval" | "triangle" | "square" | "rectangle";
/** Level 1 sorting also shows triangles that look different and irregular four-sided shapes (L1-20). */
export type StarpathSortShape = StarpathShape | "right-triangle" | "thin-triangle" | "kite" | "trapezium";
/** The Level 2 shape set (data/activities/starpath/level2/l2-shapes). */
export type StarpathLevel2ShapeId = "circle" | "oval" | "triangle" | "square" | "rectangle" | "pentagon" | "hexagon" | "trapezoid";

/** One Level 1 Starpath teach card: a title, a tip, and either shapes or a row of route arrows. */
export type StarpathTeachCard = {
  title: string;
  tip: string;
  shapes?: Array<{ shape: StarpathShape; colour: string; rotation?: number; scale?: number }>;
  /** Route steps in order; a step marked wrong is drawn as the broken one. */
  arrows?: Array<{ direction: "up" | "down" | "left" | "right"; wrong?: boolean }>;
};
export type Year1PatternToken =
  | "amber-star"
  | "cyan-gem"
  | "rose-robot"
  | "blue-circle"
  | "green-square"
  | "violet-triangle";

/** What a child hears and reads for each pattern token: the gem is light blue, and children call that blue. */
export function patternTokenName(token: Year1PatternToken): string {
  return token === "cyan-gem" ? "blue gem" : token.replace("-", " ");
}

export const YEAR1_PATTERN_TOKENS: readonly Year1PatternToken[] = [
  "amber-star",
  "cyan-gem",
  "rose-robot",
  "blue-circle",
  "green-square",
  "violet-triangle",
];

const PATTERN_TOKEN_BY_NAME = new Map(YEAR1_PATTERN_TOKENS.map((token) => [patternTokenName(token), token] as const));

/** Reverse of patternTokenName: "blue gem" -> "cyan-gem". Unknown names give undefined. */
export function patternTokenFromName(name: string): Year1PatternToken | undefined {
  return PATTERN_TOKEN_BY_NAME.get(name.trim());
}

/** Turns a pattern row label ("blue gem · rose robot") back into its tokens; unknown parts give undefined. */
export function patternTokensFromRowLabel(label: string): (Year1PatternToken | undefined)[] {
  return label.split("·").map(patternTokenFromName);
}

export type StarpathObjectSceneItem = {
  id: string;
  svg: string;
  label: string;
  spaceName?: string;
  reason?: string;
};

export type StarpathGroundAssessmentToken = {
  id: string;
  label: string;
  visual:
    | { kind: "shape"; shape: StarpathShape; colour: string; rotation?: number }
    | { kind: "object"; objectId: string };
};

type StarpathGroundAssessmentTaskBase = {
  kind: "starpathGroundAssessment";
  prompt: string;
  speakText: string;
  target: number;
  rows: number;
  cols: number;
  feedback: { correct: string; wrong: string };
};

export type StarpathGroundAssessmentTask =
  | (StarpathGroundAssessmentTaskBase & {
      mode: "placement";
      tokens: StarpathGroundAssessmentToken[];
      fixed?: Array<{ token: StarpathGroundAssessmentToken; r: number; c: number }>;
      answer: Array<{ tokenId: string; r: number; c: number }>;
      relations?: Array<{ subject: string; reference: string; relation: "above" | "below" | "left" | "right" | "beside" }>;
    })
  | (StarpathGroundAssessmentTaskBase & {
      mode: "route";
      traveller: string;
      start: { r: number; c: number };
      goal?: { r: number; c: number; objectId: string };
      answerMoves: Array<"up" | "down" | "left" | "right">;
    });

type StarpathObjectTaskBase = {
  kind: "starpathObject";
  prompt: string;
  speakText: string;
  target: number;
  feedback: { correct: string; wrong: string };
};

export type StarpathObjectTask =
  | (StarpathObjectTaskBase & {
      mode: "name" | "compare";
      scene: StarpathObjectSceneItem[];
      options: Array<{ id: string; label: string }>;
      correctOptionId: string;
    })
  | (StarpathObjectTaskBase & {
      mode: "find";
      scene: StarpathObjectSceneItem[];
      correctObjectId: string;
    })
  | (StarpathObjectTaskBase & {
      mode: "classify";
      scene: StarpathObjectSceneItem[];
      groups: Array<{ id: string; label: string; speakText: string }>;
      assignments: Record<string, string>;
    })
  | (StarpathObjectTaskBase & {
      mode: "build";
      modelName: string;
      /** the connected model is drawn as one SVG in this viewBox with these defs. */
      viewBox: string;
      defs: string;
      /** shapes/objects the child taps; place one into the part it matches. */
      palette: Array<{ id: string; shape: string; svg: string; label: string }>;
      /** the model's parts; each carries a solid fragment, a socket fragment and a hit-box. */
      slots: Array<{ id: string; label: string; shape: string; solid: string; ghost: string; hit: { x: number; y: number; w: number; h: number } }>;
    });

/** Time-based difficulty gates (strict) */
export function getDifficultyFromTime(elapsedSeconds: number): Difficulty {
  if (elapsedSeconds < 270) return "easy";   // 0:00–4:30
  if (elapsedSeconds < 440) return "medium"; // 4:30–7:20
  return "hard";                              // 7:20–9:00
}

/** Scale a numeric range by difficulty */
export function diffRange(
  difficulty: Difficulty,
  easy: [number, number],
  medium: [number, number],
  hard: [number, number]
): [number, number] {
  if (difficulty === "easy") return easy;
  if (difficulty === "medium") return medium;
  return hard;
}

/** Pick a value from difficulty-scaled range */
export function diffPick(
  difficulty: Difficulty,
  easy: number,
  medium: number,
  hard: number
): number {
  if (difficulty === "easy") return easy;
  if (difficulty === "medium") return medium;
  return hard;
}

/** Ground W9/W10: after the hands-on step the child taps how many. Both steps must be right. */
export type GroundCountCheck = {
  prompt: string;
  options: number[];
  answer: number;
};

export type PracticeTask = (
  | {kind:"level8Question";realm:import("@/lib/level8-config").Level8Realm;prompt:string;speakText:string;options:string[];answer:string;question:import("@/data/activities/level8/shared").Level8Question;feedback:{correct:string;wrong:string}}
  | {kind:"cave7Question";prompt:string;speakText:string;options:string[];answer:string;question:import("@/data/activities/cave7/shared").Cave7Question;feedback:{correct:string;wrong:string}}
  | {kind:"space7Question";prompt:string;speakText:string;options:string[];answer:string;question:import("@/data/activities/year7Space/questions").Space7Question;feedback:{correct:string;wrong:string}}
  | import("@/lib/starpath-independent-construction").IndependentConstructionTask
  | {
      /** Independent Chance Hollow weekly-quiz item. Quiz questions are generated
       * outside lesson generators and carry their own apparatus and feedback. */
      kind: "chanceQuizQuestion";
      prompt: string;
      speakText: string;
      options: string[];
      answer: string;
      visual?: ChanceVisual;
      feedback: { correct: string; wrong: string };
    }
  | {
      /** Independent Pattern Peaks quiz/assessment item. The question payload is
       * authored outside the lesson generator so assessment evidence never
       * reuses a taught lesson instance. */
      kind: "patternPeaksQuestion";
      prompt: string;
      speakText: string;
      target: number;
      question: import("@/data/activities/year2/lessonEngine").TypedResponseQuestion | import("@/data/activities/year2/lessonEngine").MultipleChoiceQuestion;
      answerCount?: number;
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      presentation?: "assessment";
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "repeatingPattern";
      mode: "identify_unit";
      prompt: string;
      speakText: string;
      sequence: Year1PatternToken[];
      unitOptions: Year1PatternToken[][];
      answerUnit: Year1PatternToken[];
    }
  | {
      kind: "repeatingPattern";
      mode: "continue";
      prompt: string;
      speakText: string;
      sequence: Year1PatternToken[];
      palette: Year1PatternToken[];
      answer: Year1PatternToken[];
    }
  | {
      kind: "repeatingPattern";
      mode: "create";
      prompt: string;
      speakText: string;
      repeatUnit: Year1PatternToken[];
      repeats: number;
      palette: Year1PatternToken[];
    }
  | {
      kind: "mcq";
      /** Week 4: the counters and empty groups a "groups of" question is about. */
      groupPicture?: { groups: number; total: number };
      prompt: string;
      options: string[];
      answer: string;
      feedback?: { correct: string; wrong: string };
      /** Level 5 lessons: the hint bar's method line (what to look at, never the result). See lib/level5-lesson-hint.ts. */
      hint?: string;
      // Optional apparatus drawn above the options (used by Chance Hollow).
      visual?: ChanceVisual;
      // Optional picture for each option, keyed by the option text.
      optionIcons?: Record<string, string>;
    }
  | {
      // Chance Hollow: run a chance tool `spins` times and record each result by
      // tapping the outcome it lands on, building a real tally.
      kind: "chanceSpinTally";
      prompt: string;
      tool: "spinner" | "coin" | "die";
      // The equal-weight pool drawn from, as outcome keys (repeat a key to weight
      // it). For a spinner each key is the wedge colour; for a coin "heads"/
      // "tails"; for a die "1".."6".
      draw: string[];
      spins: number;
      // Distinct outcomes shown as tally rows. `colour` is set for spinner keys.
      labels: { key: string; name: string; colour?: string }[];
      // Level 5: once the tally is complete, the child types the relative frequency of this
      // outcome from their own results ("What fraction of your 12 spins landed on red?").
      followUpKey?: string;
    }
  | {
      // Chance Hollow: auto-run a chance tool, watch it tally itself, then answer
      // a question about the results. `compareTrials` runs the experiment twice
      // to show variation.
      kind: "chanceAutoTally";
      prompt: string;
      tool: "spinner" | "coin" | "die";
      draw: string[];
      spins: number;
      labels: { key: string; name: string; colour?: string }[];
      // `predictMatch` asks the student to predict whether two trials will match
      // before running them; `predictMost` asks them to predict the most likely
      // outcome first. Both reveal and grade the prediction after running.
      mode: "most" | "least" | "compareTrials" | "compareFrequencies" | "predictMatch" | "predictMost";
      // Level 5 (CH5-27): the question asked after a "most" run, in place of "Which came up the most often?".
      question?: string;
      /** Level 4 W6 (L4-CH-01): the child spins once at a time and taps the tally for each result. */
      recordByHand?: boolean;
      /** What the child is told after answering, when the card's own default does not fit. */
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Chance Hollow L4 (Year 4, AC9M4P02): draw a counter from a bag, then put
      // it back (replace → chances stay the same, independent) or keep it (→ the
      // bag changes, dependent), and answer how the next draw is affected.
      kind: "chanceDependentDraw";
      prompt: string;
      bag: { key: string; name: string; colour: string; count: number }[];
      drawKey: string; // which colour is drawn
      action: "replace" | "keep";
      askKey: string; // the colour the question is about
      question: string;
      options: string[];
      answer: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Chance Hollow: build a fair spinner by giving each colour an equal number
      // of parts.
      kind: "chanceBuildFair";
      prompt: string;
      colours: { key: string; name: string; colour: string }[];
      maxParts: number;
      /** The unfair parts the spinner starts with (default 3 and 1). */
      start?: readonly [number, number];
    }
  | {
      // Chance Hollow: predict how many of `spins` spins land on the target
      // colour, then run them and compare against Chanzia's prediction.
      kind: "chancePredictCount";
      prompt: string;
      wedges: string[];
      targetKey: string;
      targetName: string;
      spins: number;
    }
  | {
      // Chance Hollow: compare two or three real tools shown side by side, then
      // pick the answer (which has more chance / more outcomes / are they equal).
      kind: "chanceCompare";
      prompt: string;
      tools: { visual: ChanceVisual; label: string; caption?: string }[];
      options: string[];
      answer: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Chance Hollow Level 5: repair a two-dice race by grouping outcomes with
      // equal total frequency, then test the repaired rules against Chanzia.
      kind: "chanceDiceRace";
      prompt: string;
      choices: {
        id: string;
        label: string;
        playerDifferences: number[];
        chanziaDifferences: number[];
      }[];
      answerId: string;
      opponentName: string;
      opponentImage: string;
      winningScore: number;
      // Level 5 (CH5-02): no pair counts are printed on the rules. The child picks rules, types
      // how many of the 36 dice pairs each racer gets, and only fair rules start the race.
      countPairs?: boolean;
    }
  | {
      kind: "chanceScalePortal";
      prompt: string;
      sourceLabel: string;
      targetValue: number;
      scaleStep: number;
      displayMode: "decimal" | "percent" | "mixed";
      // Optional: show the real tool (with winning outcomes highlighted) so the
      // child estimates from the picture rather than a text label.
      scene?: { tool: "spinner" | "bag" | "die"; winning: number; total: number };
    }
  | {
      // Chance Hollow L6: tap the equivalent forms (decimal / percent) of a given
      // chance — fraction/decimal/percentage matching.
      kind: "chanceFormMatch";
      prompt: string;
      anchorLabel: string;
      options: { label: string; correct: boolean }[];
    }
  | {
      kind: "chanceProbabilityForge";
      prompt: string;
      tool: "spinner" | "bag" | "die";
      targetWinning: number;
      total: number;
      initialWinning: number;
      targetLabel: string;
      /** "percent": the target is shown only as a percentage, so it is changed to a fraction before building. */
      targetForm?: "percent";
      /** The wrong sheet's worked reason (Level 6 percentage builds). */
      feedback?: { correct: string; wrong: string };
      sourceWinning?: number;
      // When true, after the build is fixed the child spins their repaired
      // device 10 times against Chanzia's to see who lands more winning outcomes.
      battle?: boolean;
    }
  | {
      kind: "chanceSimulationLab";
      prompt: string;
      tool: "spinner" | "coin" | "die";
      winning: number;
      total: number;
      stages: number[];
      targetName: string;
      challenge: "predict" | "compare" | "convergence";
      // For `convergence`: which data-driven question the second phase asks about
      // the run just completed. Makes each lesson's follow-up unique instead of the
      // same fixed evidence-claim MCQ. Omitted → the generic claim MCQ.
      analysis?: "closest" | "furthest" | "gap";
    }
  | {
      kind: "chanceModelDebugger";
      prompt: string;
      scenario: string;
      /** The heading over the scenario and the check button's words (default "Simulation brief", "Run diagnostic"). */
      briefLabel?: string;
      checkLabel?: string;
      machines: { id: string; title: string; detail: string; fair: boolean }[];
      answerId: string;
      reason: string;
      /** The wrong sheet's worked reason (Level 6 plans and two-run ideas use their own reason). */
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "chanceMasterTrial";
      prompt: string;
      targetWinning: number;
      total: number;
      trials: number;
      observed: number;
      opponentName: string;
      opponentImage: string;
    }
  | {
      kind: "order3";
      prompt: string;
      numbers: number[];
      direction: "ASC" | "DESC";
    }
  | {
      kind: "count";
      prompt: string;
      count: number;
      max: number;
    }
  | {
      kind: "audioPick";
      prompt: string;
      targetNumber: number;
      cards: number[];
      speechText?: string;
    }
  | {
      kind: "numberHunt";
      prompt: string;
      targetNumber: number;
      tiles: number[];
    }
  | {
      kind: "matchPairs";
      prompt: string;
      config: {
        min?: number;
        max?: number;
        pairsCount?: number;
        rounds?: number;
        mode?: "number-number" | "number-word";
      };
    }
  | {
      kind: "countObjects";
      prompt: string;
      config?: {
        min?: number;
        max?: number;
      };
    }
  | {
      kind: "fillTheJar";
      prompt: string;
      total?: number;
      target?: number;
      config?: {
        minTarget?: number;
        maxTarget?: number;
        rounds?: number;
        increments?: number[];
      };
    }
  | {
      kind: "countCircle";
      prompt: string;
      totalDots?: number;
      target?: number;
      config?: {
        minTarget?: number;
        maxTarget?: number;
        totalDots?: number;
        rounds?: number;
      };
    }
  | {
      kind: "typeNumber";
      prompt: string;
      target?: number;
      word?: string;
      answer?: number;
      min?: number;
      max?: number;
    }
  | {
      kind: "numberLadder";
      prompt: string;
      start: number;
      target: number;
      min: number;
      max: number;
    }
  | {
      kind: "numberLineTap";
      prompt: string;
      min: number;
      max: number;
      target: number;
    }
  | {
      kind: "numberLineJump";
      prompt: string;
      min: number;
      max: number;
      start: number;
      target: number;
      step?: number;
      steps?: number[];
    }
  | {
      kind: "chartFill";
      prompt: string;
      min: number;
      max: number;
      missing: number[];
    }
  | {
      kind: "groundMatch";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      targetNumberName?: string;
      /** A subitising (quick-look) item: the amount is seen at once, never touched and counted one by one. */
      quickLook?: boolean;
      visualType: "ground-number-card" | "ground-quantity-card" | "ground-flash-match-card";
      promptType:
        | "number_to_numeral"
        | "numeral_to_group"
        | "group_to_numeral"
        | "number_to_objects"
        | "match_pair"
        | "word_audio_match"
        | "numeral_to_word"
        | "word_to_numeral"
        | "word_pair_match"
        | "same_or_different_group";
      helperVariant?: "numbot" | "speech_bubble" | "memory";
      objectType?: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      patternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
      shownNumeral?: number;
      shownQuantity?: number;
      shownWord?: string;
      shownSequence?: Array<number | "__">;
      shownSecondQuantity?: number;
      shownSecondObjectType?: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      shownSecondPatternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
      options: Array<{
        id: string;
        kind: "numeral" | "quantity" | "pair" | "word";
        numeral?: number;
        word?: string;
        quantity?: number;
        objectType?: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
        patternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
        pairNumeral?: number;
        pairQuantity?: number;
        pairWord?: string;
        pairParts?: number[];
        pairPartObjectTypes?: Array<"dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs">;
        pairPartLayouts?: Array<"dice" | "ten_frame" | "domino" | "finger" | "symmetry">;
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundCollect";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      totalObjects: number;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundBuild";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      compareMode?: "exact" | "more_than" | "less_than";
      compareBase?: number;
      visualStyle?: "double_ten_frame" | "energy_cell_grid" | "build_trays" | "crate_system" | "reactor_cells" | "stacked_groups" | "collection_shelves";
      maxBuild?: number;
      startingBuilt?: number;
      referenceGroup?: {
        quantity: number;
        objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
        patternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
      };
      /** "givenPart": the reference is the part already there and the child builds the rest, not a copy. */
      referenceRole?: "copy" | "givenPart";
      buildMode?: "single" | "split";
      exampleParts?: number[];
      showExample?: boolean;
      hideSplitSupport?: boolean;
      exampleObjectTypes?: Array<"dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs">;
      examplePartLayouts?: Array<"dice" | "ten_frame" | "domino" | "finger" | "symmetry">;
      splitObjectTypes?: Array<"dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs">;
      splitPartLayouts?: Array<"dice" | "ten_frame" | "domino" | "finger" | "symmetry">;
      requireDifferentFromExample?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundCompare";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      comparisonType: "more" | "less" | "equal" | "biggest" | "smallest" | "order" | "statement" | "match" | "different";
      helperVariant?: "numbot" | "battle" | "flash" | "ten_frame";
      visualStyle?: "balance_panels" | "reactor_cells" | "collection_shelves" | "crate_system" | "double_ten_frame" | "energy_cell_grid" | "stacked_groups";
      statementRelation?: "more" | "less" | "equal";
      referenceGroup?: {
        quantity: number;
        objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
        patternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
      };
      referenceRevealMs?: number;
      groups: Array<{
        id: string;
        quantity: number;
        objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
        patternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
      }>;
      correctGroupId?: string;
      correctOrderIds?: string[];
      orderDirection?: "ASC" | "DESC";
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundFlash";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      displayNumber?: number;
      promptAfterReveal?: string;
      objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      patternLayout?: "dice" | "ten_frame" | "domino" | "finger" | "symmetry";
      revealType?: "objects" | "numeral";
      revealMs?: number;
      options: Array<{
        id: string;
        numeral?: number;
        numerals?: number[];
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundHunt";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      tiles: Array<{
        id: string;
        numeral: number;
        isTarget: boolean;
      }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundSequence";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      sequence: Array<number | "__">;
      options: Array<{
        id: string;
        numeral?: number;
        numerals?: number[];
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundTapCount";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      options: Array<{
        id: string;
        numeral: number;
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundMoveCount";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      options: Array<{
        id: string;
        numeral: number;
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundFeed";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      objectType: "energy_orbs" | "robot_tokens";
      totalObjects: number;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundSoundCount";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      options: Array<{
        id: string;
        numeral: number;
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundOrderTap";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      startNumber?: number;
      pathNumerals?: number[];
      direction?: "ASC" | "DESC";
      uiMode?: "path" | "order";
      badgeLabel?: string;
      tiles: Array<{
        id: string;
        numeral: number;
      }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundGrowingCount";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      objectType: "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs" | "crystals" | "bolts" | "futuristic_coins" | "planets" | "rockets" | "number_orbs";
      revealMs?: number;
      options: Array<{
        id: string;
        numeral: number;
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundOrdinal";
      prompt: string;
      speakText?: string;
      introPrompt?: string;
      targetNumber: number;
      badgeLabel?: string;
      scenario: "line" | "race" | "train" | "podium" | "rockets" | "queue" | "stepping_stones";
      mode: "identify" | "relative" | "place" | "same_position" | "which_place";
      characters: Array<{
        id: string;
        label: string;
        emoji: string;
      }>;
      order: Array<string | null>;
      raceStartOrder?: Array<string | null>;
      raceProgressOrders?: Array<Array<string | null>>;
      raceDurationMs?: number;
      secondaryOrder?: Array<string | null>;
      targetPosition?: number;
      positionOptions?: number[];
      secondaryTargetPosition?: number;
      targetCharacterId?: string;
      secondaryTargetCharacterId?: string;
      referenceCharacterId?: string;
      relation?: "before" | "after";
      revealMs?: number;
      correctBoolean?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundSpatial";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scenario: "lab" | "map" | "obstacle" | "portal_room" | "treasure" | "maze";
      mode: "identify" | "place" | "same_position" | "changed_position";
      characters: Array<{
        id: string;
        label: string;
        emoji: string;
      }>;
      slots: Array<{
        id: string;
        label: string;
        row: number;
        col: number;
      }>;
      placementBySlot: Record<string, string | null>;
      secondaryPlacementBySlot?: Record<string, string | null>;
      targetCharacterId?: string;
      secondaryTargetCharacterId?: string;
      targetSlotId?: string;
      secondaryTargetSlotId?: string;
      bankCharacterIds?: string[];
      correctBoolean?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "groundFoundation";
      mode: "add_to";
      prompt: string;
      speakText?: string;
      start: number;
      change: number;
      object: "crystals" | "robots" | "stars";
      countCheck?: GroundCountCheck;
    }
  | {
      kind: "groundFoundation";
      mode: "take_away";
      prompt: string;
      speakText?: string;
      total: number;
      change: number;
      object: "crystals" | "robots" | "stars";
      countCheck?: GroundCountCheck;
    }
  | {
      kind: "groundFoundation";
      mode: "which_change";
      prompt: string;
      speakText?: string;
      before: number;
      after: number;
      object: "crystals" | "robots" | "stars";
    }
  | {
      kind: "groundFoundation";
      mode: "equal_share";
      prompt: string;
      speakText?: string;
      total: number;
      groups: number;
      countCheck?: GroundCountCheck;
    }
  | {
      kind: "groundFoundation";
      mode: "equal_group";
      prompt: string;
      speakText?: string;
      total: number;
      groupSize: number;
      countCheck?: GroundCountCheck;
    }
  | {
      kind: "groundFoundation";
      mode: "identify_pattern";
      prompt: string;
      speakText?: string;
      sequence: string[];
      options: string[][];
      answer: string[];
    }
  | {
      kind: "groundFoundation";
      mode: "continue_pattern";
      prompt: string;
      speakText?: string;
      sequence: string[];
      options: string[];
      answer: string;
    }
  | {
      kind: "groundFoundation";
      mode: "create_pattern";
      prompt: string;
      speakText?: string;
      repeatUnit: string[];
      repeats: number;
    }
  | {
      kind: "measurementCompare";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "pour": objects are [pour from, pour into]; correctOptionId is the one that holds more, or "same". */
      scene: "intro" | "pair" | "trio" | "order" | "sequence" | "sort" | "pour";
      /** Intro scene: themeable Meazurex copy (falls back to the length copy). */
      introBody?: string[];
      introIcon?: string;
      targetMode?: "longer" | "taller" | "longest" | "shortest" | "heavier" | "lighter" | "heaviest" | "lightest";
      /** "sort" scene: two labelled baskets; correctOptionId is the right one.
       *  `fill` (0..1) renders a mini container at that level (capacity bins)
       *  instead of the emoji icon. */
      bins?: Array<{ id: string; label: string; icon: string; fill?: number }>;
      /** Fill-state task (Lesson 3): renders the fillable water gauge in
       *  compare/trio/order scenes instead of the flat container image. */
      fillState?: boolean;
      objects: Array<{
        id: string;
        label: string;
        icon: string;
        compareValue: number;
        axis: "length" | "height" | "mass" | "capacity" | "duration" | "day" | "timeofday" | "calendar";
        /** Optional visible fill amount for capacity scenes, 0..1 */
        waterLevel?: number;
        accent: "gold" | "teal" | "violet" | "rose" | "sky" | "leaf";
        /** Optional real image (transparent PNG/SVG). Falls back to `icon` emoji. */
        imageSrc?: string;
      }>;
      /** Correct ordering of object ids for the "order" scene (first slot → last). */
      orderedIds?: string[];
      /** Optional explicit slot labels for the "order" scene. */
      orderLabels?: string[];
      /** Objects already shown before the "?" in the "sequence" scene. */
      sequencePrefix?: Array<{
        id: string;
        label: string;
        icon: string;
        compareValue: number;
        axis: "length" | "height" | "mass" | "capacity" | "duration" | "day" | "timeofday" | "calendar";
        waterLevel?: number;
        accent: "gold" | "teal" | "violet" | "rose" | "sky" | "leaf";
        /** Optional real image (transparent PNG/SVG). Falls back to `icon` emoji. */
        imageSrc?: string;
      }>;
      teachingMoments?: Array<{
        id: string;
        title: string;
        objects?: Array<{
          label: string;
          icon: string;
          compareValue: number;
          axis: "length" | "height" | "mass" | "capacity" | "duration" | "day" | "timeofday" | "calendar";
          waterLevel?: number;
          accent: "gold" | "teal" | "violet" | "rose" | "sky" | "leaf";
          /** Optional real image (transparent PNG/SVG). Falls back to `icon` emoji. */
          imageSrc?: string;
}>;
        left: {
          label: string;
          icon: string;
          compareValue: number;
          axis: "length" | "height" | "mass" | "capacity" | "duration" | "day" | "timeofday" | "calendar";
          waterLevel?: number;
          accent: "gold" | "teal" | "violet" | "rose" | "sky" | "leaf";
          /** Optional real image (transparent PNG/SVG). Falls back to `icon` emoji. */
          imageSrc?: string;
};
        right: {
          label: string;
          icon: string;
          compareValue: number;
          axis: "length" | "height" | "mass" | "capacity" | "duration" | "day" | "timeofday" | "calendar";
          waterLevel?: number;
          accent: "gold" | "teal" | "violet" | "rose" | "sky" | "leaf";
          /** Optional real image (transparent PNG/SVG). Falls back to `icon` emoji. */
          imageSrc?: string;
};
        narration: string;
      }>;
      correctOptionId: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Ground W1 L3 — measuring paths with equal informal units.
      kind: "measurePath";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "intro": this lesson's own helper lines (the card has its first lesson's lines otherwise). */
      introLines?: string[];
      // Year 2 adds "difference": two measured objects shown, MCQ on "how many
      // more / fewer units" (quantifying the gap, not just "which is longer").
      // Year 2 W4 L1 accuracy activities: "reMeasure" (measure with big blocks →
      // a bit left over → re-measure with smaller blocks that tile exactly →
      // count), "moreOrFewer" (predict: smaller blocks give more or fewer?),
      // "countSmall" (count the small blocks that fit exactly).
      // W4 L2 adds "compareAccuracy": same object measured with big (leftover)
      // and small (exact) blocks — decide which is exact / the exact number / why.
      // W4 "finishGap"/"fillSmall": earlier single-answer fill activities.
      // "measureYourWay": OPEN-ENDED — the child adds big and/or small blocks
      // however they like to measure the object exactly (many valid answers;
      // a big block won't fit a 1-unit gap, so small blocks finish it off).
      // W4 L2 "Estimate It": estimateGuess (pick a sensible guess), estimateSlider
      // (drag your guess, then check), estimateLonger (guess which is longer).
      // Level 1 W1 L2 "strip": indirect comparison — a paper strip is held against the first path's
      // object, marked, then held against the second; which is longer? No units are shown.
      scene: "intro" | "count" | "compare" | "build" | "order" | "same" | "difference" | "reMeasure" | "moreOrFewer" | "countSmall" | "compareAccuracy" | "finishGap" | "fillSmall" | "measureYourWay" | "estimateGuess" | "estimateSlider" | "estimateLonger" | "strip";
      /** W4 L2 estimate activities: real object photo(s) to estimate by eye. */
      estimatePair?: Array<{ id: string; imageSrc: string; label: string; blocks: number }>;
      estimateMin?: number;
      estimateMax?: number;
      estimateStart?: number;
      estimateTolerance?: number;
      estimateMeasurement?: {
        objectLengthUnits: number;
        bigUnitSize: number;
        smallUnitSize: number;
        expectedBigCount: number;
        expectedSmallCount: number;
        gapAmount: number;
        correctAnswer: number;
        closeRange: [number, number];
      };
      /** Unit being used to measure (footstep / block / star / flower / stone).
       *  Rendered as an illustrated glyph; unitEmoji/unitLabel are hints only. */
      unitEmoji?: string;
      unitLabel?: string;
      /** Year 1+: a real object illustration shown above the measuring blocks
       *  ("measure this pencil"). Omit for abstract Prep paths. */
      objectImageSrc?: string;
      objectLabel?: string;
      /** "count" scene: a single path of this many equal units, MCQ on length. */
      pathLength?: number;
      options?: number[];
      correctAnswer?: number;
      /** "compare" scene: two paths; tap the longer one. */
      paths?: Array<{
        id: string;
        length: number;
        unitEmoji: string;
        unitLabel: string;
        objectImageSrc?: string;
        objectLabel?: string;
      }>;
      correctPathId?: string;
      /** "order" scene: tap cards from shortest to longest. */
      correctOrderIds?: string[];
      /** "build" scene: build a path exactly this many units long. */
      targetLength?: number;
      maxUnits?: number;
      /** "intro" scene: worked example paths shown during the teaching sequence. */
      teachingPaths?: Array<{
        length: number;
        unitEmoji: string;
        caption: string;
        objectImageSrc?: string;
        objectLabel?: string;
      }>;
      /** Year 2 W4 ("between"/"accuracy", and an optional teaching example on
       *  "intro"): an object measured over `wholeBlocks` whole units whose tip
       *  may extend partway past the last block. `overhang` is 0 (exact) or a
       *  fraction 0<x<1 of one unit poking past `wholeBlocks` (never reaches the
       *  next whole unit). Renders a faint "ghost" of the next block + a dashed
       *  boundary line so "between N and N+1" reads clearly. */
      betweenItem?: {
        id?: string;
        imageSrc?: string;
        label?: string;
        wholeBlocks: number;
        overhang: number;
      };
      /** "accuracy": two measured objects (one exact, one between); tap the one
       *  that would measure more precisely with a smaller unit (correctItemId). */
      betweenItems?: Array<{
        id: string;
        imageSrc?: string;
        label?: string;
        wholeBlocks: number;
        overhang: number;
      }>;
      correctItemId?: string;
      /** "between"/"compareAccuracy": text MCQ. (Mirrors the massMeasure
       *  "reason" text-option pattern.) */
      textOptions?: string[];
      correctTextOption?: string;
      /** "compareAccuracy" (W4 L2) answer mode:
       *   tapExact    — tap the exact measurement (small blocks),
       *   exactNumber — pick the exact number,
       *   whyExact    — pick why it's exact,
       *   sameLength  — same object as N big / 2N small (both exact): is it the
       *                 same length, or longer? (teaches: bigger number ≠ longer). */
      accuracyMode?: "tapExact" | "exactNumber" | "whyExact" | "sameLength";
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W1 L3 — valid measurement (AC9M1M02): informal units
      // must be uniform, end-to-end, with no gaps and no overlaps.
      kind: "measureValidity";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "choose" | "diagnose" | "fix";
      /** Object being measured (optional context image above the blocks). */
      objectImageSrc?: string;
      objectLabel?: string;
      /** Number of blocks in the (intended) measurement. */
      length: number;
      /** "choose": several block arrangements; tap the correct (fair) one. */
      arrangements?: Array<{ id: string; flaw: "none" | "gap" | "overlap"; flawIndex?: number }>;
      correctArrangementId?: string;
      /** "diagnose"/"fix": a single arrangement with this flaw. */
      flaw?: "none" | "gap" | "overlap";
      flawIndex?: number;
      /** "diagnose": which flaw labels to offer. */
      diagnoseOptions?: Array<"none" | "gap" | "overlap">;
      /** "intro": worked teaching examples. */
      teachingArrangements?: Array<{ flaw: "none" | "gap" | "overlap"; flawIndex?: number; caption: string }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W2 L1 — measuring mass with uniform informal units
      // (AC9M1M01: compare mass indirectly using balance cubes). An object sits
      // on a live balance scale against N identical "balance cubes".
      kind: "massMeasure";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "intro": this lesson's own helper lines (the card has its first lesson's lines otherwise). */
      introLines?: string[];
      // Year 2 adds "difference" (MCQ on "how many more cubes") and "reason"
      // (two measured objects + a text MCQ justifying which has greater mass).
      scene: "intro" | "count" | "compare" | "order" | "equal" | "fairChoose" | "fairJudge" | "fairFix" | "difference" | "reason";
      /** "count": one object balancing this many cubes; MCQ on the cube count.
       *  "difference": MCQ answer is the cube difference between the two items. */
      object?: { imageSrc?: string; label: string; cubes: number };
      options?: number[];
      correctAnswer?: number;
      /** "compare"/"order"/"equal"/"difference": measured objects on balance scales. */
      items?: Array<{ id: string; imageSrc?: string; label: string; cubes: number }>;
      compareMode?: "greater" | "less";
      correctOptionId?: string;
      /** "reason": text options justifying which object has greater mass. */
      textOptions?: string[];
      correctTextOption?: string;
      /** "compare": hide the "· N cubes" labels (e.g. "which measures 5 cubes?"). */
      hideCounts?: boolean;
      /** "order": correct order of item ids (lightest→heaviest or reverse). */
      orderedIds?: string[];
      /** "equal": the reference object the student matches by mass. */
      target?: { imageSrc?: string; label: string; cubes: number };
      /** Fairness scenes — a measurement is FAIR when every cube is the same
       *  size. `fairUnits` are the rendered cube sizes (uniform = fair). */
      fairUnits?: number[];
      fair?: boolean;
      /** "fairChoose": several measurements; tap the fair one (correctOptionId). */
      fairArrangements?: Array<{ id: string; imageSrc?: string; label: string; units: number[] }>;
      /** "intro": worked teaching scales shown during the teaching sequence. */
      teachingItems?: Array<{ imageSrc?: string; label: string; cubes: number; caption?: string }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W3 — first formal mass units. Lesson 1 introduces
      // grams (g) and kilograms (kg) through sensible unit choices.
      kind: "massUnit";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene:
        | "intro"
        | "chooseUnit"
        | "sort"
        | "sensibleMeasure"
        | "mistakeCheck";
      object?: { imageSrc?: string; emoji?: string; label: string; unit: "g" | "kg"; sensibleMass?: string };
      statement?: string;
      options?: string[];
      correctOption?: string;
      items?: Array<{ imageSrc?: string; emoji?: string; label: string; unit: "g" | "kg" }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W3 — reusable formal mass scale tasks.
      kind: "massScale";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "markWorth" (Level 4 W2): what is each small mark on this dial worth? Typed, with its unit. */
      scene: "intro" | "read" | "match" | "realistic" | "compare" | "order" | "difference" | "markWorth";
      scaleType?: "dial" | "digital";
      /** Level 4 W2: the dial this task is read on (20 g, 50 g, 0.25 kg marks); the precision default otherwise. */
      dial?: { max: number; majorStep: number; minorStep: number };
      /** Level 4: read partial graduations (0.5 kg, 50 g) with a coarser minor
       *  step and an analog dial by default. */
      precision?: boolean;
      /** Draw the dial a mass this size would use (Level 3 reads every kilogram on the 0-20 kg dial). */
      dialMass?: number;
      object?: { label: string; emoji: string; mass: number; unit: "g" | "kg" };
      items?: Array<{ label: string; emoji: string; mass: number; unit: "g" | "kg" }>;
      scales?: Array<{ id: string; mass: number; unit: "g" | "kg"; scaleType?: "dial" | "digital" }>;
      options?: string[];
      correctOption?: string;
      /** Practice-only typed numeric response for "how much heavier" tasks.
       *  MCQ quiz rendering still uses options/correctOption. */
      answerValue?: number;
      answerUnit?: "g" | "kg";
      correctOptionId?: string;
      orderedLabels?: string[];
      statement?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W3 L1 — measuring capacity with uniform informal
      // units (AC9M1M01). A container is measured as N identical "cups".
      kind: "capacityMeasure";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "intro": this lesson's own helper lines (the card has its first lesson's lines otherwise). */
      introLines?: string[];
      scene: "intro" | "count" | "compare" | "order" | "equal" | "difference" | "fairChoose" | "fairJudge" | "betterUnit";
      /** "count": one container holding this many cups; MCQ on the cup count. */
      container?: { imageSrc?: string; label: string; cups: number };
      options?: number[];
      correctAnswer?: number;
      /** "compare"/"order"/"equal": measured containers shown with cup counts. */
      items?: Array<{ id: string; imageSrc?: string; label: string; cups: number }>;
      compareMode?: "more" | "less";
      correctOptionId?: string;
      /** "compare": hide the "· N cups" labels (e.g. "which holds 5 cups?"). */
      hideCounts?: boolean;
      /** "order": correct order of item ids (smallest→largest or reverse). */
      orderedIds?: string[];
      /** "equal": the reference container the student matches by capacity. */
      target?: { imageSrc?: string; label: string; cups: number };
      /** Capacity fairness / sensible unit scenes. */
      fairComparisons?: Array<{
        id: string;
        containerImageSrc?: string;
        label: string;
        left: { unit: "cup" | "spoon" | "measuringJug" | "bucket"; count: number };
        right: { unit: "cup" | "spoon" | "measuringJug" | "bucket"; count: number };
      }>;
      fairComparison?: {
        containerImageSrc?: string;
        label: string;
        left: { unit: "cup" | "spoon" | "measuringJug" | "bucket"; count: number };
        right: { unit: "cup" | "spoon" | "measuringJug" | "bucket"; count: number };
      };
      fair?: boolean;
      problemOptions?: string[];
      correctProblem?: string;
      sensibleUnits?: Array<{ id: string; unit: "cup" | "spoon" | "measuringJug" | "bucket"; label: string }>;
      /** "intro": worked teaching containers shown during the teaching sequence. */
      teachingItems?: Array<{ imageSrc?: string; label: string; cups: number; caption?: string }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W4 L1 — duration in hour/day/week (AC9M1M03).
      // Activity scenes are matched to / ordered by their usual duration unit.
      kind: "durationUnit";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "intro": this lesson's own helper lines (the card has its first lesson's lines otherwise). */
      introLines?: string[];
      scene: "intro" | "classify" | "compare" | "order" | "sort";
      /** "classify": one activity scene; tap Hour / Day / Week. */
      activity?: { imageSrc?: string; label: string; unit: "hour" | "day" | "week" };
      /** "compare"/"order"/"sort": activity scenes (sort places each into its unit bin). */
      items?: Array<{ id: string; imageSrc?: string; label: string; unit: "hour" | "day" | "week" }>;
      compareMode?: "longer" | "shorter";
      correctOptionId?: string;
      /** "order": correct order of item ids (shortest→longest duration). */
      orderedIds?: string[];
      /** "intro": worked teaching scenes shown during the teaching sequence. */
      teachingItems?: Array<{ imageSrc?: string; label: string; unit: "hour" | "day" | "week"; caption?: string }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W5 L1 — 7 days make a week, and weeks repeat
      // (AC9M1M03). Extended in W5 L2 to show that weeks sit inside months.
      kind: "weekCycle";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "build" | "count" | "next" | "missing" | "whichWeek" | "weekOrMonth" | "findWeeks" | "whichBigger" | "buildMonth";
      /** "build": day cards (shuffled) to order Monday→Sunday. */
      items?: Array<{ id: string; imageSrc?: string; label: string }>;
      orderedIds?: string[];
      /** "buildMonth": numbered week-rows to stack into a month (4 weeks). */
      monthWeeks?: Array<{ id: string; label: string; dates: number[] }>;
      /** render calendar cells with running dates instead of weekday letters. */
      numbered?: boolean;
      /** "count": how many days in a week. */
      options?: number[];
      correctAnswer?: number;
      /** "weekOrMonth"/"whichBigger": text answer options. */
      textOptions?: string[];
      correctTextOption?: string;
      /** "weekOrMonth"/"findWeeks"/"whichBigger": one row = one week, many rows = a month. */
      weekRows?: number;
      highlightRow?: number;
      visualMode?: "week" | "month";
      visualLabel?: string;
      /** "next": the day cards leading up to the "?" slot. */
      sequence?: Array<{ id: string; imageSrc?: string; label: string }>;
      /** "next"/"missing": day-card answer options. */
      choices?: Array<{ id: string; imageSrc?: string; label: string }>;
      /** "missing": the week strip with one slot null (the gap to fill). */
      strip?: Array<{ id: string; imageSrc?: string; label: string } | null>;
      /** "whichWeek": groups of day cards; tap the one that is a full week. */
      groups?: Array<{ id: string; days: Array<{ id: string; imageSrc?: string; label: string }> }>;
      correctOptionId?: string;
      /** "intro": worked week-strip examples. */
      teachingDays?: Array<{ id: string; imageSrc?: string; label: string }>;
      introTitle?: string;
      introBody?: string[];
      introVisual?: "weekCycle" | "weekToMonth" | "monthCycle";
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W6 L1 — find/read dates on a month calendar and
      // connect events to dates (AC9M1M03). The date is the NUMBER in the cell.
      kind: "calendarFind";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "find" | "read" | "event" | "match";
      /** Month grid: number of days, and which weekday (0=Mon..6=Sun) day 1 sits on. */
      days: number;
      startWeekday: number;
      monthLabel?: string;
      /** "find"/"event": tap the cell with this date. */
      targetDate?: number;
      /** "read"/"match": the highlighted date the student reads. */
      markedDate?: number;
      /** "intro": a date highlighted for teaching. */
      highlightDate?: number;
      /** event icons placed on dates (icon = cake | trophy | gift | music | star). */
      events?: Array<{ date: number; label: string; icon: string }>;
      /** "event": the event the student must find on the calendar. */
      askEventLabel?: string;
      /** "read": number answer options. */
      options?: number[];
      correctAnswer?: number;
      /** "match": event-name answer options. */
      textOptions?: string[];
      correctTextOption?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W6 L2 — move through a month calendar (AC9M1M03):
      // find the next/previous date, and jump one week later/earlier. Dates move
      // in a predictable pattern; a week is +7 / -7 (one row) on the grid.
      kind: "calendarNavigate";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      // Year 2 W7 adds "between" (count the day-jumps between two dates —
      // exclusive of the start), "whichCount" (pick the correct between-count),
      // "months" (months of the year / days in each month), "until"/
      // "eventCompare"/"eventPlan" (count forward to familiar calendar events),
      // "dateLabel" (read the date number under a month title), and
      // "missingDate" (solve before/after calendar clues by tapping a date).
      scene: "intro" | "next" | "before" | "explore" | "between" | "whichCount" | "months" | "until" | "eventCompare" | "eventPlan" | "dateLabel" | "missingDate" | "weekday";
      /** Month grid: number of days, and which weekday (0=Mon..6=Sun) day 1 sits on. */
      days: number;
      startWeekday: number;
      monthLabel?: string;
      /** The date the student starts on (highlighted on the grid / path). */
      fromDate?: number;
      /** "between"/"whichCount": the end date; the answer is the number of
       *  day-jumps from fromDate to toDate (toDate - fromDate). */
      toDate?: number;
      /** "next"/"before": which way the path points (visual + wording). */
      direction?: "next" | "before" | "later" | "earlier";
      /** Step size for the path strip/arrow: 1 for next/before, 7 for a week jump. */
      stepDays?: number;
      /** "explore": tap the cell this many days away — the answer date. */
      targetDate?: number;
      /** "next"/"before"/"whichCount": number answer options. */
      options?: number[];
      correctAnswer?: number;
      /** Year 2 W7 L2: familiar events placed on a monthly calendar. */
      events?: Array<{ date: number; label: string; icon: string }>;
      /** Year 2 W7 L2: event the student is counting toward. */
      askEventLabel?: string;
      /** "months": month-name text options (e.g. which month comes next). */
      monthName?: string;
      textOptions?: string[];
      correctTextOption?: string;
      /** "months": a short strip of consecutive months to show the sequence —
       *  the answer month is `blank` (a gap the child fills), with the months
       *  around it visible (e.g. …March, [ ? ], May…). */
      monthStrip?: Array<{ label: string; blank?: boolean; highlight?: boolean }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W6 L3 — use a calendar to plan events (AC9M1M03):
      // read when an event is, place an event on a date, and compare which event
      // comes first/last. Heavy event icons; minimal reading. "Plan my week."
      kind: "calendarEvent";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "when" | "place" | "compare";
      /** Month grid: number of days, and which weekday (0=Mon..6=Sun) day 1 sits on. */
      days: number;
      startWeekday: number;
      monthLabel?: string;
      /** Events shown on the calendar (icon = cake|trophy|bus|party|book|palette|run). */
      events?: Array<{ date: number; label: string; icon: string }>;
      /** "when": which event's date the student reads, with number options. */
      askEventLabel?: string;
      options?: number[];
      correctAnswer?: number;
      /** "place": the event to drop onto the calendar, and the date to tap. */
      placeLabel?: string;
      placeIcon?: string;
      targetDate?: number;
      /** "compare": pick the event that happens first or last. */
      compareMode?: "first" | "last";
      textOptions?: string[];
      correctTextOption?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W7 L1 — yesterday / today / tomorrow on a simple
      // timeline (AC9M1M03). Time language, not calendar dates: yesterday = the
      // day before today. Events sit on a Yesterday -> Today -> Tomorrow line.
      kind: "timeSequence";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "which" | "before" | "build" | "meaning" | "when" | "sort" | "next";
      /** Level 1 Week 7: every question names today ("Today is Wednesday."). */
      today?: string;
      /** "intro": the helper's lines and the days it draws, each tagged with its time word. */
      introLines?: string[];
      introDays?: Array<{ day: string; when: "yesterday" | "today" | "tomorrow" }>;
      /** Events on the days train: each carriage's day name and its distance from today (-1 = yesterday). */
      slots?: Array<{ offset: number; day: string; label: string; icon: string }>;
      /** "which": which time word the student must find the event for. */
      askWhen?: "yesterday" | "today" | "tomorrow";
      /** "which"/"before"/"meaning"/"when"/"next": text answer options. */
      textOptions?: string[];
      correctTextOption?: string;
      /** "when": the event the question is about. */
      eventIcon?: string;
      /** "next": the picture for each answer option. */
      optionIcons?: Record<string, string>;
      /** "build"/"sort": shuffled event cards, each tagged with its time word and day name. */
      buildItems?: Array<{ label: string; icon: string; when: "yesterday" | "today" | "tomorrow"; day: string }>;
      /** "build": the expected order; "sort": the hoops to sort into. */
      orderedWhen?: Array<"yesterday" | "today" | "tomorrow">;
      /** "build"/"sort"/"next": the story. Build gives each event's time word (the carriages show days);
       *  sort and next give each event's day (the child works out the time word). */
      story?: string[];
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 2 W5+ — reusable analog clock mechanic. The clock
      // is controlled by snapped time states first; free hand dragging can be
      // layered on later without changing the task data.
      kind: "analogClock";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "read" | "build" | "chooseClock";
      mode: "read" | "build";
      granularity: "hour" | "halfHour" | "quarterHour";
      targetHour: number;
      targetMinute: 0 | 15 | 30 | 45;
      options?: Array<{
        id: string;
        label: string;
        hour: number;
        minute: 0 | 15 | 30 | 45;
      }>;
      correctOptionId?: string;
      teachingPoints?: string[];
      teachingSteps?: Array<{
        label: string;
        text: string;
        focus: "minute" | "hour" | "time";
      }>;
      showDigital?: boolean;
      /** Assessment builds start with no hour or minute choice selected. */
      assessmentMode?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 1 W8 L1 — sequencing familiar routine events using
      // first / next / last (AC9M1M03). Daily routine scenes are primary.
      kind: "routineSequence";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "intro": this lesson's own helper lines (the card has its first lesson's lines otherwise). */
      introLines?: string[];
      // W8 L2 "Build My Day" adds: "partOfDay" (classify one event as
      // morning/afternoon/evening/night) and "next" (continue a routine chain).
      scene: "intro" | "first" | "build" | "fix" | "meaning" | "partOfDay" | "next";
      /** Scene "first": which end of the routine to find (default "first"). */
      ask?: "first" | "last";
      /** "first": cards to compare. "partOfDay": the single event to classify.
       *  "next": the routine chain shown so far (in order), ending in a "?". */
      items?: Array<{ id: string; label: string; icon: string; order: number; imageSrc?: string }>;
      /** "meaning"/"partOfDay": answer options ("partOfDay" = day-part words).
       *  "next": holds the correct option id in correctTextOption. */
      textOptions?: string[];
      correctTextOption?: string;
      /** "build": shuffled cards to place into time order.
       *  "next": the answer option cards (correct one matches correctTextOption id). */
      buildItems?: Array<{ id: string; label: string; icon: string; order: number; imageSrc?: string }>;
      /** "fix": a visible wrong chain that the student repairs. */
      brokenItems?: Array<{ id: string; label: string; icon: string; order: number; imageSrc?: string }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 2 W2 L3 — "Measuring Detective": choose the best
      // measuring tool for an object and justify why (AC9M2M01, appropriate
      // strategies). Tools = cubes / ruler / tape measure / trundle wheel /
      // footsteps. Image-ready: each tool/object renders a premium image when
      // `imageSrc` exists, else a lucide icon (iconKey).
      kind: "toolChoice";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "best" | "whyBad" | "whyBest" | "reflection" | "measureUnit" | "sameObject" | "completeMeasure" | "estimateReveal" | "measureIt";
      /** W4 L3: object length in base units (paper clips), for sizing the
       *  horizontal measurement line + drop targets. */
      objectLengthUnits?: number;
      /** Optional teaching-strip tools for intro scenes. */
      introTools?: Array<{ id: string; label: string; focus: string; iconKey: string; imageSrc?: string }>;
      /** Optional intro briefing lines (overrides the default teaching copy). */
      introLines?: string[];
      /** The object being measured (shown in the middle). */
      object?: { label: string; iconKey: string; imageSrc?: string };
      /** "best"/"whyBest": tool option cards; tap the best (correctToolId).
       *  `focus` is an optional one-line description under the label (L5 W5). */
      tools?: Array<{ id: string; label: string; iconKey: string; imageSrc?: string; focus?: string }>;
      correctToolId?: string;
      /** "whyBad": a wrong tool shown with the object; pick why it's a bad fit. */
      wrongTool?: { label: string; iconKey: string; imageSrc?: string };
      /** "whyBad"/"whyBest"/"reflection": text reason options. */
      reasonOptions?: string[];
      correctReason?: string;
      /** W4 L3: show the same object measured by different informal units. */
      measurementRows?: Array<{ id: string; unitLabel: string; unitIconKey: string; unitImageSrc?: string; count: number }>;
      /** W4 L3 complete-measure task: student adds missing unit markers. */
      completeMeasurement?: { unitLabel: string; unitIconKey: string; unitImageSrc?: string; shownCount: number; targetCount: number };
      correctCount?: number;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Generic, reusable interactive balance scale for equivalence activities
      // (Measurelands "Balance the Scales" and any future same-weight tasks).
      // The student fills/edits one pan; the scale is solved when both pans
      // weigh the same. Weights are abstract whole "units" (never shown).
      kind: "balanceScale";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** Non-interactive teaching demo: auto-animates tip-left/right/level. */
      demo?: boolean;
      /** "Recognise" mode: a pre-set scale the student judges Balanced / Not. */
      judge?: boolean;
      /** "Find the balanced scale": several mini-scales; tap the balanced one. */
      scales?: Array<{
        id: string;
        left: Array<{ id: string; label: string; icon: string; imageSrc?: string; weight: number }>;
        right: Array<{ id: string; label: string; icon: string; imageSrc?: string; weight: number }>;
      }>;
      correctScaleId?: string;
      /** "Fix the scale": pick the action (add/remove) that balances it. */
      fixActions?: Array<{ id: string; label: string; icon?: string }>;
      correctFixId?: string;
      /** Items already resting on each pan. */
      leftItems: Array<{ id: string; label: string; icon: string; imageSrc?: string; weight: number }>;
      rightItems: Array<{ id: string; label: string; icon: string; imageSrc?: string; weight: number }>;
      /** Which pan the student fills/edits; the other stays fixed. */
      target: "left" | "right";
      supply: {
        // "pile" = tap to add copies of a single unit (add/remove freely until
        //          balanced — forgiving). "shelf" = pick ONE candidate (scored).
        mode: "pile" | "shelf";
        items: Array<{ id: string; label: string; icon: string; imageSrc?: string; weight: number }>;
        /** pile only: max copies the student may add. */
        maxAdds?: number;
      };
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W1 "Ruler Ridge" — the reusable Ruler mechanic
      // (AC9M3M01/M02). Measure objects in WHOLE centimetres against a premium
      // ruler that ALWAYS starts at 0. Objects are rendered (not photos) so their
      // width maps exactly to the ruler scale and lines up on the 0 mark. Scenes:
      //   "intro"     — Professor Gauge introduces the ruler (teaching demo).
      //   "startZero" — tap the mark we start measuring from (correct = 0 cm).
      //   "measure"   — read the length of one object aligned to 0 (cm options).
      //   "compare"   — two measured objects; tap the longer/shorter one.
      kind: "rulerMeasure";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "startZero" | "measure" | "compare" | "whichRuler" | "order" | "spotWrong";
      /**
       * Level 4 precision reading (AC9M4M01): render fine millimetre graduations
       * with a longer 5 mm mark so readings can fall on a half centimetre. Object
       * lengths and answer options may be halves (e.g. 7.5). Off = whole-cm ruler
       * (Level 3). Same ruler component either way — do not build a second ruler.
       */
      precision?: boolean;
      /** Length of the drawn ruler in whole centimetres (e.g. 12, 20). */
      rulerCm: number;
      /** Single-object scenes: the object measured on the ruler. Defaults to starting at 0. */
      object?: { label: string; icon: string; lengthCm: number; startCm?: number };
      /** L4 W4 L1: the curved edge the string went around (drawn above the ruler), so the string's length is its perimeter. */
      boundary?: { shape: "leaf" | "pond"; name: string };
      /** "startZero": the cm marks offered as taps (correct = 0). */
      tickOptions?: number[];
      correctTick?: number;
      /** "startZero": also offer a non-number "edge of the ruler" distractor. */
      includeEdgeOption?: boolean;
      /** "measure": whole-cm answer options; correct = object.lengthCm. */
      options?: number[];
      correctAnswer?: number;
      /** "compare": two measured objects; tap the longer (or shorter). */
      compareObjects?: Array<{ label: string; icon: string; lengthCm: number; startCm?: number }>;
      compareMode?: "longer" | "shorter";
      correctLabel?: string;
      /** "compare": optional numeric comparison question (for difference tasks). */
      differenceOptions?: number[];
      correctDifference?: number;
      /** "measure": optional detective wording for checking a bad measurement. */
      detectiveOptions?: string[];
      correctDetectiveAnswer?: string;
      displayedMeasurement?: number;
      /** "whichRuler" (L4 W1 L2): the same object shown on several rulers with a
       *  claimed reading; pick the one aligned to 0 AND read correctly. */
      rulerOptions?: Array<{ id: string; startCm: number; claim: number; correct: boolean }>;
      /** "order" (L4 W1 L3): measured objects to arrange shortest → longest. */
      orderObjects?: Array<{ label: string; icon: string; lengthCm: number }>;
      /** "spotWrong" (L4 W1 L3): objects each with Professor Gauge's claimed
       *  reading; tap the one whose claim doesn't match its ruler. */
      claimObjects?: Array<{ label: string; icon: string; lengthCm: number; claim: number; isWrong: boolean }>;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W2 "Metre Mountain" — unit sense (AC9M3M01): a metre
      // is 100 cm, and you CHOOSE the sensible unit for a length. No calculation,
      // no reading a scale — intuition + tool choice. Reuses the ruler/metre-stick
      // visual language (extension of the ruler component). Scenes:
      //   "intro"        — Professor Gauge shows the metre stick (100 cm = 1 m).
      //   "aboutMetre"   — is this object about one metre? (yes / no)
      //   "whichTool"    — measure it with the ruler (cm) or the metre stick (m)?
      //   "compareMetre" — is it shorter / about / longer than one metre?
      kind: "unitChoice";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      // W2 L1 scenes: aboutMetre / whichTool / compareMetre.
      // W2 L2 scenes: whichUnit (cm vs m), sort (tap objects into cm/m bins),
      //               spotMistake (is Professor Gauge's unit sensible?).
      // W2 L3 adds bestEstimate (pick the most sensible estimate, cm/m options).
      scene: "intro" | "aboutMetre" | "whichTool" | "compareMetre" | "whichUnit" | "sort" | "spotMistake" | "bestEstimate";
      /** The familiar object being judged (emoji MATCHES the label). */
      object?: { label: string; icon: string };
      /** Choice labels in display order; correctOption must be one of them. */
      options?: string[];
      correctOption?: string;
      /** "sort": the objects to sort into the cm / m bins. */
      items?: Array<{ label: string; icon: string; unit: "cm" | "m" }>;
      /** "spotMistake": Professor Gauge's claim, e.g. "The tree is 4 centimetres tall." */
      statement?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 5 (Year 5) W1 "Metric Mastery" (AC9M5M01): choosing the
      // most appropriate metric unit — and smaller units when accuracy matters.
      // A new Level-5 DECISION mechanic: students choose the unit (and sometimes
      // the instrument) BEFORE measuring, then justify it. Decimal reading is
      // Week 2, not here — Week 1 stays whole-unit and decision-focused.
      kind: "metricUnit";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "chooseUnit" | "sortBins" | "spotMistake" | "accuracyPick" | "toolAndUnit" | "justify";
      attribute?: "length" | "mass" | "capacity" | "temperature";
      /** The object being measured (emoji MUST match the label). */
      object?: { label: string; emoji: string; context?: string };
      /** Unit chip options in display order; correctOption is one of them. */
      options?: string[];
      correctOption?: string;
      /** "intro": the unit ladder to teach (small -> large), with an example each. */
      ladder?: Array<{ unit: string; example: string; emoji: string }>;
      /** "sortBins": the unit bins and the objects to sort into them. */
      bins?: Array<{ unit: string; label: string }>;
      metricItems?: Array<{ id: string; label: string; emoji: string; unit: string }>;
      /** "spotMistake": Professor Gauge's claim with a silly unit. */
      statement?: string;
      /** "toolAndUnit": the instrument options + the correct instrument. */
      tools?: Array<{ id: string; label: string; emoji: string }>;
      correctTool?: string;
      /** "justify": reason options + the correct reason. */
      reasonOptions?: string[];
      correctReason?: string;
      /** Optional teaching sub-note under the object (e.g. accuracy framing). */
      note?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 5 (Year 5) W2 "Precision Measurement" (AC9M5M01): use a
      // COMBINATION of units (m + cm, kg + g, L + mL) for a more accurate measure.
      // A drawn graduated instrument (tape measure for length; readout gauge for
      // mass/capacity) plus reading, comparing and matching mixed-unit values.
      // Reading + comparing only — no conversions. This is the permanent Level
      // 5-6 precision measurement mechanic.
      kind: "precisionMeasure";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "readMixed" | "whichAccurate" | "compareMixed" | "matchMixed" | "problem";
      attribute?: "length" | "mass" | "capacity";
      /** The value shown on the instrument, in SMALL units (cm / g / mL). */
      valueSmall?: number;
      /** readMixed / whichAccurate / matchMixed / problem: string options + correct. */
      options?: string[];
      correctOption?: string;
      /** The object being measured (emoji matches label). */
      object?: { label: string; emoji: string; context?: string };
      /** compareMixed: two measurements (small-unit values) to compare. */
      pair?: {
        a: { valueSmall: number; label: string; emoji: string };
        b: { valueSmall: number; label: string; emoji: string };
      };
      compareMode?: "larger" | "smaller";
      correctSide?: "a" | "b";
      /** intro: a rough vs precise reading to contrast. */
      beforeAfter?: { before: string; after: string };
      /** problem: reason options + the correct reason. */
      reasonOptions?: string[];
      correctReason?: string;
      /** Optional teaching sub-note. */
      note?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 5 (Year 5) W6 "Time Travellers" (AC9M5M03): compare 12-
      // and 24-hour time. Times are stored as MINUTES from midnight (0-1439).
      // Handles the classic traps (13:00 vs 3:00, midnight/noon).
      kind: "time24";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      // Lesson 1: intro / convert / match / mistake (multiple choice).
      // Lesson 2: same (12-hour clock beside a 24-hour station clock), order (drag five
      //   mixed times into order), type24 (type the 24-hour time of a story time).
      // Lesson 3: departure (type a board's 24-hour time as 12-hour + am/pm), midnight
      //   (type the 24-hour time of a 12:xx am/pm time), open (is the place open? pick the reason).
      scene: "intro" | "convert" | "match" | "mistake" | "same" | "order" | "type24" | "departure" | "midnight" | "open";
      /** The time being read, minutes from midnight. */
      minutes?: number;
      /** "same": the 24-hour station clock time compared with `minutes`. */
      compareMinutes?: number;
      /** "order": the times to order, each shown in 12-hour or 24-hour form. */
      orderTimes?: Array<{ id: string; label: string; minutes: number }>;
      /** "type24": the part of the day, as a cue beside the clock. */
      dayPart?: "Morning" | "Afternoon" | "Evening" | "Night";
      /** "departure": the board, earliest first; `minutes` is the asked row's time. */
      board?: Array<{ dest: string; minutes: number }>;
      /** "departure": the asked destination. */
      boardDest?: string;
      /** "midnight": which reference card the question is about. */
      midnightCard?: "midday" | "midnight";
      /** "open": the place's sign and who arrives. */
      venue?: { name: string; opensMin: number; closesMin: number; note: string };
      visitor?: string;
      /** "convert": which way — 12→24 (default) or 24→12. */
      direction?: "to24" | "to12";
      /** Show the analog clock alongside (match / convert). */
      showClock?: boolean;
      /** MCQ options (already formatted strings) + correct. Typed and ordering scenes
       *  keep the answer in `correctOption` too ("18:45", "4:20 pm", "00:30, 9:40 am, ..."). */
      options?: string[];
      correctOption?: string;
      /** "mistake": Professor Gauge's wrong conversion claim. */
      statement?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 5 (Year 5) W6 "Time Travellers" (AC9M5M03): interpret and
      // use timetables. An interactive table of services with 24-hour departs/
      // arrives, filter chips, tap-to-select a row, and MCQ for computed answers.
      kind: "timetable";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "find" | "compare" | "mcq";
      context?: { label: string; emoji: string };
      /** Services. Times are minutes from midnight; shown as 24-hour HH:MM. */
      rows: Array<{ id: string; route: string; emoji?: string; dest: string; departMin: number; arriveMin: number }>;
      /** Filter chips (by destination) to narrow the table. */
      filters?: Array<{ id: string; label: string; dest: string }>;
      /** "find"/"compare": the correct service row to tap. */
      answerRowId?: string;
      /** "mcq": options + correct (e.g. elapsed time). */
      options?: string[];
      correctOption?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 5 (Year 5) W7 "Angle Masters" (AC9M5M04): estimate,
      // measure and construct angles with a protractor. Whole degrees, 0-180 (no
      // reflex). The dual-scale protractor is the permanent L5-L6 instrument.
      kind: "protractor";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "learn" | "estimate" | "closest" | "guess" | "alien" | "read" | "whichScale" | "mistake" | "construct";
      /** The angle in whole degrees (0-180). */
      angle?: number;
      /** Which arm sits on 0° — decides the correct scale (measure scenes). */
      baselineSide?: "left" | "right";
      /** Scaffolding: highlight the correct scale (full) / just the baseline / none. */
      guidance?: "full" | "baseline" | "none";
      /** Engineering context (bridge / ramp / roof ...). */
      context?: { label: string; emoji: string };
      /** MCQ degree options + correct (estimate / closest / read / whichScale). */
      options?: number[];
      correctOption?: number;
      /** "guess": Gauge's estimate and whether it's sensible. */
      guessValue?: number;
      sensible?: boolean;
      /** "mistake": Gauge's wrong reading + reasoning options. */
      statement?: string;
      reasonOptions?: string[];
      correctReason?: string;
      /** "construct": the target angle to build. */
      targetDeg?: number;
      /** "construct" in a quiz: the child builds with no target marker and records the angle (marked within 1°). */
      record?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W2 L3 "Estimate then Measure" (AC9M3M01): the full
      // measuring cycle — estimate first, measure with the ruler / metre stick,
      // then compare. Estimation is rewarded by CLOSENESS (🎯 exact / 👏 very
      // close / 👍 close), not marked right/wrong. Scenes:
      //   "intro"    — Professor Gauge: estimate first, measure second, check.
      //   "estimate" — (optionally choose cm/m first) → pick an estimate → reveal
      //                the real length on the ruler/metre stick → closeness medal.
      kind: "estimateMeasure";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "estimate";
      /** The unit this object is measured in. */
      unit?: "cm" | "m";
      /** The object + its real whole-number length in `unit`. Emoji MATCHES label. */
      object?: { label: string; icon: string; length: number };
      /** Estimate choices (in `unit`); the real length may be one of them. */
      estimateOptions?: number[];
      /** Activity C: ask the student to choose cm or m before estimating. */
      chooseUnitFirst?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W4 "Capacity Lab" (AC9M3M01/M02) — Learn → Read → Apply.
      // L1 (unit sense): chooseUnit / sort / spotMistake.
      // L2 (read the jug): readJug / matchJug / whichJug.
      // L3 (apply): compareMore / order / howMuchMore (typed difference).
      kind: "capacity";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene:
        | "intro"
        | "chooseUnit"
        | "sort"
        | "spotMistake"
        | "readJug"
        | "matchJug"
        | "whichJug"
        | "compareMore"
        | "order"
        | "howMuchMore"
        /** Level 4 W2: what is each small mark on this jug worth? Typed, with its unit. */
        | "markWorth";
      /** Level 4: read partial jug graduations (0.5 L, 250 mL) — minors unlabelled. */
      precision?: boolean;
      /** The familiar container being judged (emoji MATCHES the label; `image` is shown instead when there is one). */
      object?: { label: string; emoji: string; image?: string };
      /** Text MCQ options + the correct one (chooseUnit / spotMistake / whichJug). */
      options?: string[];
      correctOption?: string;
      /** "sort": containers to sort into the mL / L bins. */
      items?: Array<{ label: string; emoji: string; image?: string; unit: "mL" | "L" }>;
      /** "spotMistake": Professor Gauge's capacity claim. */
      statement?: string;
      /** "readJug": a single jug to read; number options are in `numberOptions`. */
      /** `minorStep`: the unnumbered marks (Level 3 reads between the numbers on them; Level 4 W2 uses 100 mL, 50 mL, 0.25 L); default majorStep/5, or the precision default at Level 4. */
      jug?: { value: number; unit: "mL" | "L"; max: number; majorStep: number; minorStep?: number };
      numberOptions?: number[];
      correctNumber?: number;
      readUnit?: "mL" | "L";
      /** "matchJug": several jugs; tap the one that matches the asked amount. */
      jugs?: Array<{ id: string; value: number; unit: "mL" | "L"; max: number; majorStep: number; minorStep?: number }>;
      correctJugId?: string;
      /** Level 3 "matchJug": bigger jugs with bold marks, so every unnumbered mark can be counted. */
      largeJugs?: boolean;
      /** "compareMore"/"order"/"howMuchMore": measured containers to reason about. */
      compareItems?: Array<{ label: string; emoji: string; image?: string; value: number; unit: "mL" | "L" }>;
      compareMode?: "more" | "less";
      correctLabel?: string;
      orderedLabels?: string[];
      /** "howMuchMore": the typed numeric answer + its unit (same unit, no conversions). */
      answerValue?: number;
      answerUnit?: "mL" | "L";
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 4 W3 "Temperature" (AC9M4M01) — read a thermometer in
      // degrees Celsius (whole numbers, 0–40, no negatives/decimals) and use the
      // readings. Reuses the reusable MeasurelandsThermometer (analog + digital).
      //   read    — read one thermometer (number options; optional Gauge claim).
      //   match   — several thermometers; tap the one showing the target temp.
      //   compare — tap the warmest / weather-appropriate item.
      //   order   — arrange items coldest → warmest.
      kind: "temperature";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "read" | "match" | "compare" | "order";
      display?: "analog" | "digital";
      /** "read": the thermometer's reading + bracketing number options. */
      value?: number;
      options?: number[];
      correctNumber?: number;
      /** "read" (verify): Professor Gauge's stated reading. */
      statement?: string;
      /** "match": tap the thermometer showing this temperature. */
      targetValue?: number;
      thermometers?: Array<{ id: string; value: number; display?: "analog" | "digital" }>;
      correctId?: string;
      /** "compare"/"order": labelled items with a temperature (city/day). */
      items?: Array<{ id: string; label: string; emoji?: string; value: number }>;
      correctLabel?: string;
      orderedLabels?: string[];
      /** Intro visual. */
      introValue?: number;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 4 W4 "Perimeter Path" (AC9M4M02) — CALCULATE perimeter by
      // adding the side lengths of themed land (gardens/paddocks/playgrounds/pools).
      // Whole-number sides, one metric unit, no formula (add the sides), no algebra.
      //   measureEvery — tap every side to measure it (don't miss one).
      //   calc         — type the total perimeter.
      //   choose       — pick the correct perimeter (misconception distractors).
      //   spotMissed   — Professor Gauge's total forgot a side; is he right?
      //   problem      — real-world surveyor problem (fence/path/enclosure).
      kind: "perimeterCalc";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "measureEvery" | "calc" | "choose" | "spotMissed" | "problem" | "measureOnce";
      /** Vertices of the rectilinear outline, in unit space (y up), closed. */
      poly: Array<[number, number]>;
      /** Length of each edge, in poly-edge order. */
      sideLabels: number[];
      unit: "cm" | "m";
      theme?: "garden" | "paddock" | "playground" | "pool" | "park";
      shapeName?: string;
      perimeter?: number;
      /** "measureOnce" (L5 W3): edge indices already measured (shown labelled).
       *  The remaining sides are tapped and their equal length chosen — teaching
       *  "measure once, use twice" for opposite sides. */
      measuredSides?: number[];
      /** "intro": override the default "What is perimeter?" teaching copy (L5+). */
      introLines?: string[];
      /** "calc"/"problem": typed numeric answer. */
      answerValue?: number;
      answerUnit?: "cm" | "m";
      /** "choose"/"problem": MCQ options + correct. */
      options?: number[];
      correctNumber?: number;
      /** "spotMissed": Professor Gauge's (wrong) total. */
      statement?: string;
      /** Sides drawn as "?" because the question asks for them (Level 5 missing-side problems). */
      hiddenSides?: number[];
      /** The typed answer's label when it is not the perimeter ("How much fencing?"). */
      answerLabel?: string;
      /** Level 5 Week 8 park missions: the second step, drawn on the picture (a gap for the gate, the roll, two pens apart). */
      parkStep?: { step: "gate"; gate: number } | { step: "roll"; roll: number } | { step: "twoPens" };
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 4 W6 "Time Quest" (AC9M4M03) — Convert → Calculate → Solve.
      // Convert time units, calculate elapsed time / finish time (12-hour am/pm,
      // no 24-hour, no midday crossing) and solve real-world time problems.
      // Reuses the ClockFace; adds the reusable MeasurelandsTimeline.
      kind: "timeQuest";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "matchUnits" | "convert" | "convertBuild" | "howLong" | "finishTime" | "timeline" | "compare" | "order" | "itinerary";
      /** L6 W5 "itinerary": a multi-leg plan + step-by-step MCQ questions. */
      itinerary?: { startMin: number; legs: Array<{ type: "travel" | "wait" | "activity"; label: string; emoji: string; minutes: number }> };
      steps?: Array<{ q: string; options: string[]; answer: string }>;
      /** "matchUnits": pairs of equivalent units to connect. */
      unitPairs?: Array<{ id: string; small: string; big: string }>;
      /** "convert"/"compare": text MCQ options + the correct one. */
      options?: string[];
      correctOption?: string;
      /** "convertBuild": the typed number that completes it (e.g. 2½ hours = ? minutes). */
      answerNumber?: number;
      answerUnitWord?: string;
      /** Clock times as minutes since midnight (0–1439). */
      startMin?: number;
      finishMin?: number;
      /** "howLong": the elapsed answer (minutes). "finishTime"/"timeline": start+duration. */
      durationMin?: number;
      answerMin?: number;
      /** "timeline": axis range (minutes since midnight). */
      rangeStartMin?: number;
      rangeEndMin?: number;
      /** "compare"/"order": events with times. */
      events?: Array<{ id: string; label: string; emoji?: string; startMin?: number; finishMin?: number; min?: number }>;
      correctId?: string;
      orderedIds?: string[];
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 2 equal fractional parts and fractional turns.
      kind: "fractionTurn";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "shade": the child taps parts to shade the asked fraction (Level 2 W5 L3, L2-ML-01). */
      scene: "fraction" | "turn" | "shade";
      parts?: 2 | 4 | 8;
      shadedParts?: number;
      /** Relative part sizes for a whole that is NOT split equally, so "not equal parts" can be right. */
      sizes?: number[];
      /** The whole drawn as an everyday thing: a pizza cut into slices. */
      picture?: "pizza";
      /** "shade": how many of the parts make the asked fraction (1 of 4, or 2 of 8, for one quarter). */
      shadeTarget?: number;
      turnFraction?: "quarter" | "half" | "three-quarter" | "full";
      clockwise?: boolean;
      startDirection?: "up" | "right" | "down" | "left";
      options: string[];
      correctOption: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 4 W7 "Angle Adventures" (AC9M4M04) — Recognise → Compare
      // → Apply. Angles as measures of turn; compare to a right-angle benchmark;
      // name acute/right/obtuse/straight/reflex/revolution. No degrees, no
      // protractors, no unknown-angle calculation. Reuses MeasurelandsAngle.
      kind: "angleQuest";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "pickAngle" | "compareRight" | "order" | "classify";
      /** "pickAngle"/"order": the figures to choose/arrange. */
      figures?: Array<{ id: string; kind?: "angle" | "line" | "ray" | "apart"; turn?: number; rot?: number; arm1?: number; arm2?: number; label?: string; emoji?: string }>;
      correctId?: string;
      /** "compareRight"/"classify": a single angle. */
      angle?: { turn: number; rot?: number; arm1?: number; arm2?: number };
      /** "compareRight": smaller / equal / larger than a right angle. */
      correctCompare?: "smaller" | "equal" | "larger";
      /** "classify": angle-name options + the correct name. */
      options?: string[];
      correctOption?: string;
      /** Optional real-world object framing. */
      context?: { label: string; emoji: string };
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W5 "Time Trails" (AC9M3M03) — Understand → Estimate → Compare.
      // Duration reasoning with seconds/minutes/hours; NOT reading a clock.
      // L1: chooseUnit / sort / spotMistake.  L2: estimate / bestEstimate / (challenge).
      // L3: compareLonger / order / howMuchLonger (typed).
      kind: "duration";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene:
        | "intro"
        | "unitFact"
        | "chooseUnit"
        | "sort"
        | "spotMistake"
        | "estimate"
        | "bestEstimate"
        | "contextEstimate"
        | "compareLonger"
        | "order"
        | "howMuchLonger"
        | "convert";
      /** "convert" (Level 3 Week 5 Lesson 3): `count` of the bigger unit, each `per` of `answerUnit`. */
      convert?: { count: number; from: "minute" | "hour" | "day"; per: number };
      /** The familiar activity (emoji MATCHES the label). */
      activity?: { label: string; emoji: string };
      /** Text MCQ options + the correct one (chooseUnit / spotMistake / bestEstimate). */
      options?: string[];
      correctOption?: string;
      /** "contextEstimate": a real-world cloze sentence with a ___ blank to fill. */
      sentence?: string;
      /** "sort": activities to sort into the seconds / minutes / hours bins. */
      items?: Array<{ label: string; emoji: string; unit: "s" | "min" | "hr" }>;
      /** "spotMistake": Professor Gauge's duration claim. */
      statement?: string;
      /** "estimate": the activity's real duration + estimate choices (in `estimateUnit`). */
      estimateValue?: number;
      estimateUnit?: "s" | "min" | "hr";
      estimateOptions?: number[];
      /** Ask the student to choose the unit before estimating (challenge). */
      chooseUnitFirst?: boolean;
      /** "compareLonger"/"order"/"howMuchLonger": activities with durations. */
      compareItems?: Array<{ label: string; emoji: string; value: number; unit: "s" | "min" | "hr" }>;
      correctLabel?: string;
      orderedLabels?: string[];
      /** "howMuchLonger" (same unit) and "convert": the typed numeric answer + unit. */
      answerValue?: number;
      answerUnit?: "s" | "min" | "hr";
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W6 "Minute Clockworks" (AC9M3M04) — read/build analog
      // and digital time to the nearest minute. Reuses the ClockFace mechanic.
      // L1 five-minute (step 5), L2 to-the-minute (step 1), L3 build any time.
      kind: "clockMinute";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "timeWords" (Level 3 Week 6 Lesson 2): name a quarter past, half past or quarter to time in words. */
      scene: "intro" | "read" | "matchClock" | "spotTime" | "build" | "timeWords";
      /** The target time (hour 1–12, minute 0–59). Hour hand is proportional. */
      targetHour: number;
      targetMinute: number;
      /** Build/step granularity: 5 (five-minute) or 1 (to the minute). */
      minuteStep?: number;
      /** "read": analog shown → pick the digital time. "spotTime": Yes/No options. */
      options?: string[];
      correctOption?: string;
      /** "matchClock": pick the analog clock matching the asked digital time. */
      clockOptions?: Array<{ id: string; hour: number; minute: number }>;
      correctClockId?: string;
      askDigital?: string;
      /** "spotTime": the digital time Professor Gauge claims. */
      claimedTime?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W7 "Perimeter" — CONCEPTUAL preview (no formulas, no
      // calculation): perimeter = the distance all the way around the outside.
      // The reusable "Perimeter Trace" mechanic: tap each outside edge to walk the
      // boundary; it glows. Shapes are grid polyominoes (list of filled cells).
      kind: "perimeter";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "trace" | "missingSide" | "whichPath" | "compareWalk";
      /** Filled grid cells [col, row] defining the shape. */
      cells?: Array<[number, number]>;
      gridW?: number;
      gridH?: number;
      label?: string;
      emoji?: string;
      /** "trace": boundary edges already walked at the start (finish-the-path). */
      prefilled?: Array<[number, number, "top" | "right" | "bottom" | "left"]>;
      /** "missingSide": the correct missing boundary edge + tappable decoys. */
      missingSide?: [number, number, "top" | "right" | "bottom" | "left"];
      decoySides?: Array<[number, number, "top" | "right" | "bottom" | "left"]>;
      /** "whichPath": path variants on the same shape; correct = the full outside. */
      pathOptions?: Array<{ id: string; pathType: "full" | "cut" | "incomplete" }>;
      correctPathId?: string;
      /** "compareWalk": two shapes; pick the one with the longer perimeter. */
      compareShapes?: {
        a: { cells: Array<[number, number]>; label: string; emoji: string; gridW: number; gridH: number };
        b: { cells: Array<[number, number]>; label: string; emoji: string; gridW: number; gridH: number };
      };
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Year 3 W8 "Area" — CONCEPTUAL preview (no formulas): area =
      // the space inside, measured by counting equal square units. Area Builder:
      // tap square tiles to fill a shape. Understand → Count → Build.
      kind: "area";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "whichPart" | "cover" | "countSquares" | "compareArea" | "orderArea" | "buildArea" | "sameArea" | "sameDiff" | "rows" | "columns" | "arrayArea" | "calcArea" | "spotMistake" | "investigate" | "predictArray" | "formulaReveal" | "formulaIntro" | "calcDims" | "chooseArea" | "mistakeDims" | "breakIntro" | "splitChoose" | "splitDrag" | "splitWorks" | "compositeSolve" | "compositeTotal" | "compositeMistake";
      /** "compareArea" (L5 W5): compare by "area" (default) or "perimeter". */
      compareMode?: "area" | "perimeter";
      /** L6 W1 "mistakeDims" / W2 "compositeMistake": pick the error. */
      reasonOptions?: string[];
      correctReason?: string;
      /** L6 W2 (Breaking Apart Shapes): a composite shape as a decomposition into
       *  labelled rectangles (grid coords, top-left origin). */
      composite?: { gridW: number; gridH: number; rects: Array<{ x: number; y: number; w: number; h: number }> };
      /** L6 W2: draw with unit squares ("cells") or plain labelled rects ("dims"). */
      figureMode?: "cells" | "dims";
      /** "splitChoose": candidate cut lines (pos = row for "h", col for "v"). */
      splitCandidates?: Array<{ id: string; orient: "h" | "v"; pos: number; valid: boolean }>;
      /** "splitWorks": candidate splits rendered as coloured pieces; one is valid. */
      splitWorksOptions?: Array<{ id: string; orient: "h" | "v"; pos: number }>;
      correctSplitId?: string;
      /** "splitDrag": the axis to slide + the valid position that yields rectangles. */
      dragOrient?: "h" | "v";
      dragValidPos?: number;
      cells?: Array<[number, number]>;
      /** L4 W5 L1 part units: half squares (the lower-left half of each cell, cut corner to corner). */
      halfCells?: Array<[number, number]>;
      gridW?: number;
      gridH?: number;
      label?: string;
      emoji?: string;
      /** L5 W4 (Area Architects): a short design context line, e.g. "classroom
       *  carpet". Shown above the rectangle. */
      context?: string;
      /** L5 W4: animate the rows-then-columns array reveal in the intro. */
      arrayReveal?: boolean;
      /** L5 W4 "calcArea": typed answer (rows × columns). */
      answerValue?: number;
      /** L5 W4 "spotMistake": Professor Gauge's wrong area claim. */
      statement?: string;
      /** Formal square unit for Level 4 (each tile = 1 cm² or 1 m²). Level 3
       *  preview leaves this unset and reads "square units". */
      areaUnit?: "cm²" | "m²";
      /** "whichPart": one option fills the inside (area); decoys = edge / partial. */
      partOptions?: Array<{ id: string; fillType: "inside" | "edge" | "partial" }>;
      correctPartId?: string;
      /** "countSquares": number options; correct = number of cells. */
      options?: number[];
      correctNumber?: number;
      /** "buildArea": tap tiles on an empty grid until exactly this many are placed. */
      targetSquares?: number;
      /** "compareArea": two shapes; pick the greater area. */
      compareShapes?: {
        a: { cells: Array<[number, number]>; label: string; emoji: string; gridW: number; gridH: number };
        b: { cells: Array<[number, number]>; label: string; emoji: string; gridW: number; gridH: number };
      };
      /** "orderArea": shapes to order smallest → largest by area. */
      orderShapes?: Array<{ cells: Array<[number, number]>; label: string; emoji: string; gridW: number; gridH: number }>;
      /** "sameArea": pick the option shape with the same number of squares. */
      sameOptions?: Array<{ id: string; cells: Array<[number, number]>; gridW: number; gridH: number }>;
      correctSameId?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 6 (Year 6) W3 "Volume Vault" (AC9M6M03): volume of
      // rectangular prisms by building/counting cubic units and layers. No formula
      // named (that is Year 7). Isometric Volume Builder mechanic.
      kind: "volume";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "build" | "count" | "layers" | "perLayer" | "total" | "formula" | "compare" | "capacity";
      /** Prism dimensions: l = width (x), w = depth (y), h = height (layers, z). */
      dims?: { l: number; w: number; h: number };
      /** Second prism (for "compare"). */
      dimsB?: { l: number; w: number; h: number };
      /** Full layers already built when the scene opens (build "complete"). */
      prefill?: number;
      /** "build": ask the student to predict the cube count first. */
      predict?: boolean;
      /** Cubic unit for real contexts (else generic "cubic units"). */
      unit?: "cm³" | "m³";
      /** MCQ options + correct (count / layers / perLayer / compare / capacity). */
      options?: number[];
      correctNumber?: number;
      /** Typed answer (build target / total volume). */
      answerValue?: number;
      /** Real build context (crate / tank / toy box …). Emoji MATCHES label. */
      context?: string;
      emoji?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 6 (Year 6) W4 "Metric Conversions" (AC9M6M01): convert
      // between metric units of length, mass and capacity using powers of 10, with
      // decimal representations. The Metric Ladder mechanic.
      kind: "metricConvert";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      scene: "intro" | "climb" | "convert" | "labSet" | "labRead" | "compare" | "mistake";
      measure?: "length" | "mass" | "capacity";
      /** "labSet"/"labRead": the instrument scale (small unit) + range. */
      scaleUnit?: string;
      scaleMax?: number;
      scaleStep?: number;
      /** "labSet": the value to drag the instrument to (in scaleUnit). */
      targetOnScale?: number;
      /** "labRead": MCQ answer options (in the target unit). */
      options?: number[];
      fromUnit?: string;
      toUnit?: string;
      fromValue?: number;
      /** The converted value (climb / convert). */
      answerValue?: number;
      /** "compare": two measures in different units — pick the greater. */
      pairA?: { value: number; unit: string };
      pairB?: { value: number; unit: string };
      /** "mistake": Gauge's wrong conversion + why it's wrong. */
      statement?: string;
      reasonOptions?: string[];
      correctReason?: string;
      context?: string;
      emoji?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 6 (Year 6) W6 "Angle Reasoning" (enrichment; foundation
      // for Year 7 AC9M7SP03): find unknown angles using angles on a straight line
      // (180°) and around a point (360°). Reason first, check with the protractor.
      kind: "angleReason";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** "cross": two crossing lines; the missing angle is typed (answerDeg) or, with options, chosen (correctNumber). */
      scene: "intro" | "find" | "which" | "mistake" | "cross";
      /** The angle diagram: sectors that sum to 180 (line) or 360 (point); "cross" is two straight lines crossing (four sectors, a blank label is left unnamed). */
      diagram?: { type: "line" | "point" | "cross"; sectors: Array<{ deg: number; label: string; unknown?: boolean }> };
      /** "find": the unknown angle (degrees) + the total (180 / 360). */
      answerDeg?: number;
      total?: number;
      /** "which": MCQ degree options + correct. */
      options?: number[];
      correctNumber?: number;
      /** "mistake": Gauge's wrong claim + why. */
      statement?: string;
      reasonOptions?: string[];
      correctReason?: string;
      /** Offer a "check with the protractor" step (answer ≤ 180). */
      allowCheck?: boolean;
      context?: string;
      emoji?: string;
      feedback?: { correct: string; wrong: string };
    }
  | {
      // Measurelands Level 6 (Year 6) W7 "Measurement Mastery": a bespoke, multi-
      // part engineering investigation that combines strands (area, perimeter,
      // volume, time, conversion, angle) — solved step by step.
      kind: "investigation";
      prompt: string;
      speakText?: string;
      badgeLabel?: string;
      /** Scenario heading + emoji + the given facts. */
      title?: string;
      emoji?: string;
      facts?: string[];
      /** The parts, answered one at a time. `strategy` labels the maths used.
       *  `note` (W8) carries context forward before the question; `spec` labels
       *  the solved value in the running "spec so far" strip. */
      parts?: Array<{ q: string; strategy: string; options: string[]; answer: string; note?: string; spec?: string }>;
      /** W8 graduation close: pick the skill that helped most → celebration → unlock. */
      reflection?: {
        prompt: string;
        speakText?: string;
        skills: Array<{ label: string; iconKey: string; message: string }>;
      };
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "tensOnesMcq";
      prompt: string;
      min: number;
      max: number;
    }
  | {
      kind: "partitionTwoWays";
      prompt: string;
      min: number;
      max: number;
    }
  | {
      kind: "splitStepper";
      prompt: string;
      target: number;
      max?: number;
    }
  | {
      kind: "mabBuild";
      prompt: string;
      target: number;
      maxTens?: number;
      maxOnes?: number;
      feedback?: { correct: string; wrong: string };
    }
  | {
      /** Regrouping: trade 10 of the ones for a ten, then say the new tens and ones. */
      kind: "mabTrade";
      prompt: string;
      tens: number;
      ones: number;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "placeValueDice";
      prompt: string;
    }
  | {
      kind: "equalGroups";
      groups: number;
      perGroup: number;
      prompt: string;
    }
  | {
      kind: "equalGroupsMcq";
      prompt: string;
      options: { groups: number[] }[];
      correctIndex: number;
    }
  | {
      kind: "groupCountVisual";
      prompt: string;
      groups: number;
      perGroup: number;
      answer: string;
    }
  | {
      kind: "groupBoxes";
      prompt: string;
      groups: number;
      perGroup: number;
    }
  | {
      kind: "groupingEstimate";
      prompt: string;
      tensGroups: number;
      ones: number;
      /** Tens already bundled when a large collection (70 to 120) starts. */
      readyTens?: number;
      answer: string;
    }
  | {
      // Level 1 Week 4 Lesson 2: continue a skip count ("15, 20, 25, __") by typing the next number.
      kind: "skipCountNext";
      prompt: string;
      sequence: number[];
      step: number;
      answer: number;
    }
  | {
      kind: "addDots";
      prompt: string;
      a: number;
      b: number;
      maxDots: number;
    }
  | {
      kind: "ppw";
      prompt: string;
      mode: "missingWhole" | "missingPart" | "build";
      a: number;
      b: number;
      whole: number;
      missing?: "a" | "b";
    }
  | {
      kind: "mentalAdd";
      prompt: string;
      equation: string;
      strategy: "make10" | "double" | "nearDouble";
      a: number;
      b: number;
      answer: number;
    }
  | {
      kind: "subtractTakeAway";
      total: number;
      remove: number;
      mode: "equation" | "takeAway" | "startWith";
    }
  | {
      kind: "subtractMoveToTaken";
      total: number;
      remove: number;
    }
  | {
      kind: "subtractMissingPart";
      total: number;
      part: number;
    }
  | {
      kind: "tapGroupsSkipCount";
      groups: number;
      perGroup: number;
      answer: string;
    }
  | {
      kind: "buildGroupsSkipCount";
      total: number;
      perGroup: number;
      answer: string;
    }
  | {
      kind: "chooseSkipCount";
      groups: number;
      perGroup: number;
      options: string[];
      answer: string;
    }
  | {
      kind: "arrayBuilder";
      rows: number;
      cols: number;
      answer: string;
    }
  | {
      kind: "barGroupModel";
      groups: number;
      perGroup: number;
      answer: string;
    }
  | {
      kind: "missingGroupCount";
      perGroup: number;
      total: number;
      answer: string;
    }
  | {
      kind: "groupStory";
      groups: number;
      perGroup: number;
      itemLabel: string;
      containerLabel: string;
      answer: string;
    }
  | {
      kind: "howManyGroupsStory";
      total: number;
      perGroup: number;
      itemLabel: string;
      containerLabel: string;
      answer: string;
    }
  | {
      kind: "twoStepGrouping";
      groups: number;
      perGroup: number;
      broken: number;
      itemLabel: string;
      containerLabel: string;
      answer: string;
    }
  | {
      kind: "flashFacts";
      durationSeconds: number;
    }
  | {
      kind: "make10Builder";
    }
  | {
      kind: "missingNumberFacts";
    }
  | {
      kind: "doubleIt";
    }
  | {
      kind: "nearDouble";
    }
  | {
      kind: "doubleDetective";
    }
  | {
      kind: "gridRace";
    }
  | {
      kind: "factMatch";
    }
  | {
      kind: "climbLadder";
    }
  | {
      kind: "mixedReviewSprint";
      durationSeconds: number;
    }
  | {
      kind: "strategyChoice";
      total: number;
      remove: number;
      answer: number;
    }
  | {
      kind: "targetedRevision";
    }
  | {
      kind: "funGames";
    }
  | {
      kind: "subtractBar";
      total: number;
      remove: number;
    }
  | {
      kind: "mentalSubtract";
      strategy: "make10" | "factFamily" | "countUp";
      total: number;
      remove: number;
      answer: number;
    }
  | {
      kind: "storyOpChoice";
      story: string;
      answer: "add" | "subtract";
      variant: "choice" | "sort";
    }
  | {
      kind: "missingOperation";
      story?: string;
      a: number;
      b: number;
      result: number;
      answer: "+" | "-";
    }
  | {
      kind: "storySolve";
      /** Priced items, shown with real Australian money. */
      moneyItems?: { label: string; price: number }[];
      story: string;
      a: number;
      b: number;
      op: "add" | "subtract";
      answer: number;
      requireOpChoice?: boolean;
      hideEquation?: boolean;
      allowEquationInput?: boolean;
    }
  | {
      kind: "moneyMakeAmount";
      target: number;
      allowTen?: boolean;
      feedback?: { correct: string; wrong: string };
    }
  | {
      kind: "moneyChange";
      paid: number;
      cost: number;
      answer: number;
      options: string[];
    }
  | {
      kind: "moneyEnough";
      have: number;
      cost: number;
      answer: "YES" | "NO";
    }
  | {
      kind: "joinStories";
      story: string;
      a: number;
      b: number;
      options: string[];
      answer: number;
    }
  | {
      kind: "combineGroups";
      a: number;
      b: number;
      options: string[];
      answer: number;
    }
  | {
      kind: "compareGroups";
      a: number;
      b: number;
      options: string[];
      answer: number;
    }
  | {
      kind: "make20Visual";
      a: number;
      b: number;
      options: string[];
      answer: number;
    }
  | {
      kind: "moneyAddPrices";
      itemA: string;
      itemB: string;
      priceA: number;
      priceB: number;
      answer: number;
    }
  | {
      kind: "moneyHowMuchMore";
      have: number;
      cost: number;
      answer: number;
    }
  | {
      kind: "moneyChangeUp";
      paid: number;
      cost: number;
      answer: number;
    }
  | {
      kind: "buildStory";
      story: string;
      mode: "add" | "subtract";
      start: number;
      change: number;
      answer: number;
    }
  | {
      kind: "twoMats";
      story: string;
      mode: "add" | "subtract";
      a: number;
      b: number;
      total?: number;
      answer: number;
    }
  | {
      kind: "whatHappened";
      before: number;
      after: number;
      /** The marked answer: were some added or taken away? */
      answerOp: "add" | "subtract";
    }
  | {
      kind: "barModel";
      total: number;
      part: number;
      missing: number;
      answer: number;
    }
  | {
      kind: "compareBars";
      story: string;
      a: number;
      b: number;
      answer: number;
    }
  | {
      kind: "strategySelect";
      total: number;
      remove: number;
      options: string[];
      answer: number;
    }
  | {
      kind: "shareDrag";
      total: number;
      groups: number;
    }
  | {
      kind: "shareDeal";
      total: number;
      groups: number;
    }
  | {
      kind: "shareFair";
      total: number;
      groups: number;
      distribution: number[];
      isFair: boolean;
    }
  | {
      kind: "groupBoxesInput";
      total: number;
      groups: number;
    }
  | {
      kind: "groupBoxesTap";
      total: number;
      groups: number;
    }
  | {
      kind: "missingGroupSize";
      total: number;
      groups: number;
      answer: number;
    }
  | {
      kind: "packBoxes";
      total: number;
      perBox: number;
    }
  | {
      kind: "groupGrabBags";
      total: number;
      size: number;
    }
  | {
      kind: "howManyGroups";
      total: number;
      size: number;
    }
  | {
      kind: "starpathShapeIntro";
      scene: "intro";
      prompt: string;
      speakText: string;
      target: number;
      /** Which teaching layout to render. Defaults to "shapes". */
      variant?: "shapes" | "objects" | "clues" | "levelOneShapes" | "builders" | "positions" | "positionsDepth" | "directions" | "maps" | "masterShapeMap" | "masterPathway" | "masterMission" | "featureEdges" | "featureSides" | "featureParallel" | "featureCompare" | "mapLocate" | "mapPositions" | "mapRoute" | "mapMission" | "mapDebug" | "objects3d" | "objectFeatures" | "l4Composite" | "l4Solids" | "l4Model" | "l4GridRef" | "l4GridRoute" | "l4LineSym" | "l4RotSym" | "l4Integrate" | "l5Nets" | "l5Coord" | "l5Trans" | "l5Integrate" | "l6Cross" | "l6Coord" | "l6Trans" | "l6Integrate";
      heading?: string;
      /** Level 1: the lesson's own teach cards, drawn in place of the variant's fixed cards. */
      cards?: StarpathTeachCard[];
      /** Level 5: the lesson's own warm-up card in its strand's grid (prisms and pyramids, moves any way, flips, turns). */
      l5Focus?: "solids" | "moves" | "flip" | "turn";
    }
  | {
      // Level 2 · W1-4 — Shape Feature. Year 2 shape reasoning: straight vs
      // curved edges, number of sides, parallel/opposite sides, and comparing
      // two shapes. Shapes/options carry level-2 shape ids (rendered as polygons).
      kind: "starpathShapeFeature";
      mode: "edge" | "sides" | "parallel" | "compare";
      prompt: string;
      speakText: string;
      target: number;
      shapes: Array<{ id: string; colour?: string }>;
      options: Array<{ id: string; label: string; shapeId?: string }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 2 · W3 L1 "Opposite Sides" (L2-SP-01): one side is marked; the child taps the side opposite it.
      kind: "starpathOppositeSide";
      prompt: string;
      speakText: string;
      target: number;
      shapeId: StarpathLevel2ShapeId;
      markedSide: number;
      oppositeSide: number;
      /** Each side's place in words ("top", "bottom left"), by side number. */
      sideNames: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 2 · W4 — Map Reader. Locate landmarks on a simple 2D star map:
      // tap a named landmark, name what sits at a highlighted spot, or reason
      // about a landmark's position relative to another.
      kind: "starpathMapLocate";
      mode: "find" | "whatIsHere" | "relative" | "clues" | "symbol" | "viewpoint";
      prompt: string;
      speakText: string;
      target: number;
      mapId: string;
      cols: number;
      rows: number;
      landmarks: Array<{ id: string; label: string; object: string; r: number; c: number }>;
      /** Level 3: the symbol convention used to represent each landmark. */
      legend?: Array<{ symbol: string; landmarkId: string; label: string }>;
      /** find: the landmark to tap. */
      correctLandmarkId?: string;
      /** whatIsHere: the highlighted cell. */
      highlight?: { r: number; c: number };
      /** viewpoint: the explorer's tile, and the facing to show (omit facing to hide it when facing is the answer). Egocentric ahead/left/right are read from this facing, not map-north. */
      explorer?: { r: number; c: number; facing?: "N" | "E" | "S" | "W" };
      /** whatIsHere / relative / clues: multiple-choice options. */
      options?: Array<{ id: string; label: string }>;
      correctOptionId?: string;
      /** clues: two or more position clues that together identify one place. */
      clues?: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 2 · W7 — Map Route. Navigate a rover across the star map between
      // named places: follow a path, plan a constrained mission, or find and fix
      // the broken step in a route.
      kind: "starpathMapRoute";
      mode: "follow" | "choose" | "give" | "mission" | "debug";
      prompt: string;
      speakText: string;
      target: number;
      mapId: string;
      cols: number;
      rows: number;
      landmarks: Array<{ id: string; label: string; object: string; r: number; c: number }>;
      object: string;
      start: { r: number; c: number };
      goal: { r: number; c: number; object: string; label: string };
      /** follow: the ordered moves to make. */
      steps?: Array<{ direction: "up" | "down" | "left" | "right"; instruction: string; speakText: string }>;
      /** choose: candidate first moves. */
      options?: Array<{ id: string; direction: "up" | "down" | "left" | "right" }>;
      correctOptionId?: string;
      /** give / mission: movement palette and the maximum number of moves. */
      palette?: Array<"up" | "down" | "left" | "right">;
      maxSteps?: number;
      /** mission: cells to avoid, places to visit first, and the plain-language rule. */
      blocked?: Array<{ r: number; c: number }>;
      checkpoints?: Array<{ r: number; c: number; object: string; label?: string }>;
      missionRule?: string;
      singleAttempt?: boolean;
      /** debug: an ordered route with one wrong step to find. */
      debugSteps?: Array<{ id: string; direction: "up" | "down" | "left" | "right" }>;
      wrongStepId?: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 3 · W5 — Map Creator. Place named landmarks on a top-view grid
      // so every stated relative-position condition is true.
      kind: "starpathMapCreate";
      prompt: string;
      speakText: string;
      target: number;
      mapId: string;
      cols: number;
      rows: number;
      landmarks: Array<{ id: string; label: string; object: string; symbol: string }>;
      constraints: Array<{
        subjectId: string;
        relation: "above" | "below" | "leftOf" | "rightOf";
        referenceId: string;
        text: string;
      }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 3 · W6 — Egocentric Steering. Drive a rover that has a HEADING using
      // turn-left / turn-right / go-forward. Left/right are relative to the rover's
      // current facing (not map-north), and each turn changes the heading to track.
      kind: "starpathSteer";
      mode: "heading" | "firstMove" | "drive";
      prompt: string;
      speakText: string;
      target: number;
      mapId: string;
      cols: number;
      rows: number;
      landmarks: Array<{ id: string; label: string; object: string; r: number; c: number }>;
      object: string;
      start: { r: number; c: number; facing: "N" | "E" | "S" | "W" };
      goal?: { r: number; c: number; object: string; label: string };
      /** heading: the turns applied in order; the answer is the final facing. */
      turns?: Array<"left" | "right">;
      /** heading / firstMove: multiple-choice options. */
      options?: Array<{ id: string; label: string }>;
      correctOptionId?: string;
      /** drive: the command palette and a move budget. */
      palette?: Array<"left" | "right" | "forward">;
      maxSteps?: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 4 · W4 — Grid References. Create and interpret cell-based grid
      // reference systems. These are letter-number cell references, not Year 5
      // coordinate pairs or Cartesian axes.
      kind: "starpathGridReference";
      mode:
        | "referenceToCell"
        | "cellToReference"
        | "referenceToLandmark"
        | "landmarkToReference"
        | "placeAtReference"
        | "labelGrid"
        | "debug"
        | "typeReference"
        | "repairLabels";
      prompt: string;
      speakText: string;
      target: number;
      mapId: string;
      cols: number;
      rows: number;
      columnLabels: string[];
      rowLabels: string[];
      landmarks: Array<{ id: string; label: string; object: string; r: number; c: number }>;
      reference?: string;
      highlight?: { r: number; c: number };
      correctCell?: { r: number; c: number };
      correctLandmarkId?: string;
      options?: Array<{ id: string; label: string }>;
      correctOptionId?: string;
      expectedReference?: string;
      faultyColumnLabels?: string[];
      faultyRowLabels?: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 4 · W5 — author and test pathways on a labelled cell grid.
      kind: "starpathGridRoute";
      mode: "trace" | "missingReference" | "author" | "checkpoint" | "debug" | "compare";
      prompt: string;
      speakText: string;
      target: number;
      mapId: string;
      cols: number;
      rows: number;
      columnLabels: string[];
      rowLabels: string[];
      start: { r: number; c: number };
      goal: { r: number; c: number; label: string };
      blocked?: Array<{ r: number; c: number }>;
      checkpoints?: Array<{ r: number; c: number; label: string }>;
      route?: Array<"up" | "down" | "left" | "right">;
      routeOptions?: Array<{ id: string; label: string; route: Array<"up" | "down" | "left" | "right"> }>;
      correctOptionId?: string;
      referenceOptions?: Array<{ id: string; label: string }>;
      expectedReference?: string;
      maxSteps: number;
      rule: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 4 · W1–3 — composite shapes/objects and model evaluation.
      kind: "starpathComposite";
      mode: "scan" | "construct" | "alternate" | "solid" | "views" | "hidden" | "simplify" | "model" | "evaluate";
      prompt: string;
      speakText: string;
      target: number;
      designBrief: string;
      feedback: { correct: string; wrong: string };
      boardId?: string;
      // Figure-based build (W1/W3): assemble a composite figure from familiar shapes.
      figure?: { id: string; name: string; viewBox: string; parts: Array<{ id: string; label: string; shape: string; solid: string; ghost: string; hit: { x: number; y: number; w: number; h: number } }> };
      buildPalette?: string[];
      // A build from a written brief ("Create a clear … from the brief"): each part is a numbered marker at
      // `at` (viewBox units) and is described in words, without naming its shape.
      partBrief?: Array<{ partId: string; clue: string; at: { x: number; y: number } }>;
      // A quiz build worked from the brief alone: no socket is outlined, the object shows only as one
      // `outline` (an SVG path round every part), and the build is checked once every part is placed.
      briefOnly?: { outline: string };
      // Figure-based judgment: a rendered figure to analyse, or rendered figures to compare.
      figureSvg?: string;
      figureOptions?: Array<{ id: string; svg: string }>;
      // Legacy cube/cell board (W2 solid/views/hidden).
      cols?: number;
      rows?: number;
      palette?: Array<{ id: string; label: string; colour: string }>;
      targetCells?: Array<{ r: number; c: number }>;
      fixedCells?: Array<{ r: number; c: number; pieceId: string }>;
      validSolutions?: Array<Array<{ r: number; c: number; pieceId: string }>>;
      requiredPieceIds?: string[];
      maxPieces?: number;
      viewLabels?: { front: number[]; side: number[]; top: number };
      options?: Array<{ id: string; label: string }>;
      correctOptionId?: string;
      evidenceClues?: string[];
      reasonOptions?: Array<{ id: string; label: string }>;
      correctReasonId?: string;
    }
  | {
      // Level 4 · W6–7 — construct and test line or rotational symmetry.
      kind: "starpathSymmetry";
      mode: "test" | "complete" | "create" | "repair" | "record";
      prompt: string;
      speakText: string;
      target: number;
      boardId: string;
      size: number;
      line?: "vertical" | "horizontal" | "diagonal";
      rotation?: 90 | 180;
      centre?: { r: number; c: number };
      seedCells: Array<{ r: number; c: number; colour: string }>;
      editableCells?: Array<{ r: number; c: number }>;
      expectedCells: Array<{ r: number; c: number; colour: string }>;
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      minSeedCells?: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 5 · W1-3 — Nets. A cube net (hexomino) that folds into a cube. The
      // card renders the net and can hinge-fold it; interactions cover choosing a
      // net, predicting/justifying a fold, tracking faces, and building/testing nets.
      kind: "starpathNet";
      mode: "chooseNet" | "foldPredict" | "reason" | "trackCell" | "count" | "relation" | "build" | "classify" | "selectValid" | "nameSolid" | "solidFaces" | "solidParts";
      render: "options" | "single" | "build" | "solid";
      prompt: string;
      speakText: string;
      target: number;
      netId: string;
      /** For render "solid": which 3D solid the authored net folds into. */
      solid?: "cube" | "cuboid" | "triPrism" | "pyramid";
      cells?: Array<{ r: number; c: number }>;
      coloured?: boolean;
      focusKeys?: string[];
      fold?: boolean;
      showCube?: boolean;
      netOptions?: Array<{ id: string; cells: Array<{ r: number; c: number }> }>;
      correctOptionIds?: string[];
      textOptions?: Array<{ id: string; label: string }>;
      answerCells?: string[];
      multi?: boolean;
      buildFaces?: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 6 · W1-2 — Cross-sections (AC9M6SP01). A standing object is sliced by
      // a horizontal plane; the card renders the body, a draggable cut plane and the
      // resulting 2D section, and asks about the slice shape or prism/pyramid behaviour.
      kind: "starpathCrossSection";
      mode: "sliceShape" | "sliceChange" | "predict" | "prism" | "constant" | "explain";
      /** A fixed cut that is not parallel to the base: straight up and down, or tilted. Absent = the horizontal slider cut. */
      cut?: "upright" | "angled";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 6 · W6-7 — Tessellations (AC9M6SP03). The card tiles a shape by a
      // transformation rule; students judge whether it tessellates, name the rule
      // and explain the fit (angles at a shared corner sum to 360 degrees).
      kind: "starpathTessellation";
      mode: "will" | "rule" | "explain" | "notice" | "vary" | "evidence";
      prompt: string;
      speakText: string;
      target: number;
      tileId: string;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 1 — collect/gather data (AC9M1ST01). Scattered items are
      // tapped one at a time to gather into live per-category counters; once all are
      // collected the child answers a question about the counts (e.g. most/fewest).
      kind: "statisticaCollect";
      prompt: string;
      speakText: string;
      target: number;
      items: Array<{ id: string; label: string; category: string }>;
      categories: Array<{ id: string; label: string; color: string }>;
      question: string;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 1 — sort data into categories (AC9M1ST01/ST02). Tap an
      // item, tap a category bin; correct when every item is in its category.
      kind: "statisticaSort";
      prompt: string;
      speakText: string;
      target: number;
      items: Array<{ id: string; label: string; category: string }>;
      categories: Array<{ id: string; label: string; color: string }>;
      feedback: { correct: string; wrong: string };
      /** Level 5 lessons: the hint bar's method line (what to look at, never the result). See lib/level5-lesson-hint.ts. */
      hint?: string;
    }
  | {
      // Statistica Level 1 — tally marks (AC9M1ST01). "record": tap to add tally
      // marks up to a count. "read": read a shown tally and choose the number.
      kind: "statisticaTally";
      /** "list" (Level 1 Week 2 Lesson 1): the answers written one after another; type how many said one of them. */
      mode: "record" | "read" | "list";
      prompt: string;
      speakText: string;
      target: number;
      count: number;
      label: string;
      /** Level 1 record and list: the data, one picture per answer. The running count stays hidden. */
      observations?: Array<{ label: string; color: string }>;
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      feedback: { correct: string; wrong: string };
      /** Level 5 lessons: the hint bar's method line (what to look at, never the result). See lib/level5-lesson-hint.ts. */
      hint?: string;
    }
  | {
      // Statistica Level 1 — one-to-one object displays and picture graphs
      // (AC9M1ST02). "build": add one symbol per data point to each category
      // column to match its count. "read"/"compare": answer a question about a
      // completed display (how many, most/least, more/less/equal). "claim": judge
      // whether a statement about the data is true or false.
      kind: "statisticaGraph";
      /** Level 1: the survey's name, shown as the graph's heading ("Favourite Fruit"). */
      title?: string;
      mode: "build" | "read" | "compare" | "claim";
      prompt: string;
      speakText: string;
      target: number;
      // "columns" renders solid bars (column/bar graph, Year 2+); objects/pictures
      // are one-to-one displays.
      display: "objects" | "pictures" | "columns";
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      // build mode only — how much each +/- tap adds. Defaults to 1 (one-to-one);
      // Year 4 column builds use a scale > 1 (e.g. 5) so bars reach two-digit
      // frequencies against a scaled axis. Every count must be a multiple of it.
      buildStep?: number;
      // Assessment construction can begin with unsorted raw observations. The
      // student calculates each frequency before setting the columns, so target
      // values must not be printed beside the controls.
      sourceObservations?: string[];
      sourceFrequencies?: Array<{ label: string; count: number }>;
      hideBuildTargets?: boolean;
      /** Level 5 dot-plot mode: two boxes (the second may stay empty); the child types every mode, in any order. */
      allModes?: boolean;
      feedback: { correct: string; wrong: string };
      /** Level 5 lessons: the hint bar's method line (what to look at, never the result). See lib/level5-lesson-hint.ts. */
      hint?: string;
    }
  | {
      // Statistica Level 1 — order categories by frequency by tapping the
      // displayed categories into rank slots (AC9M1ST02).
      kind: "statisticaRank";
      /** Level 1: the survey's name, shown as the graph's heading ("Favourite Fruit"). */
      title?: string;
      prompt: string;
      speakText: string;
      target: number;
      direction: "most-to-least" | "least-to-most";
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      correctOrderIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 1 — compare two frequencies and actively count the
      // unmatched part of the taller one-to-one display (AC9M1ST02).
      kind: "statisticaGap";
      /** Level 1: the survey's name, shown as the graph's heading ("Favourite Fruit"). */
      title?: string;
      prompt: string;
      speakText: string;
      target: number;
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      largerCategoryId: string;
      difference: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 1 — answer by tapping a category column in the graph,
      // rather than selecting a detached text option (AC9M1ST02).
      kind: "statisticaTapGraph";
      /** Level 1: the survey's name, shown as the graph's heading ("Favourite Fruit"). */
      title?: string;
      prompt: string;
      speakText: string;
      target: number;
      ask: "most" | "fewest";
      display: "objects" | "pictures";
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      correctCategoryId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 1 — read a frequency table by selecting a row or
      // entering the frequency shown in a named row (AC9M1ST01/ST02).
      kind: "statisticaTable";
      mode: "select" | "count";
      prompt: string;
      speakText: string;
      target: number;
      rows: Array<{ id: string; label: string; color: string; count: number }>;
      correctRowId?: string;
      answerCount?: number;
      /** "Complete the table" (Level 3): this row's frequency shows "?", and a total row gives the whole count. */
      missingRowId?: string;
      total?: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica concept introduction — explains a new idea with a worked
      // example before the lesson begins asking questions.
      kind: "statisticaConcept";
      scene: "intro";
      target: number;
      title: string;
      definition: string;
      speakText: string;
      exampleLabel: string;
      exampleValues: string[];
      highlightValue: string;
      secondaryHighlightValue?: string;
      /** The word under the highlighted values: "Highest" and "Lowest" unless the idea needs others ("Most often" for the mode). */
      highlightLabel?: string;
      secondaryHighlightLabel?: string;
      explanation: string;
      continueLabel: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 3 — classify a data variable as categorical or numerical
      // (AC9M3ST01). Shows the variable and example responses; pick the type.
      kind: "statisticaClassify";
      prompt: string;
      speakText: string;
      target: number;
      variable: string;
      examples: string;
      variableLabel?: string;
      examplesLabel?: string;
      supportingDetails?: Array<{ label: string; value: string }>;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      /** A number answer (Level 5 "mode of a list"): typed in a box, marked as the matching option. */
      typedAnswerLabel?: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 3 — read a data display and choose the conclusion the
      // data supports (AC9M3ST02/ST03 "make inferences in context").
      kind: "statisticaInference";
      /** Level 4: the graph's title, drawn above it (L4-ST-03). */
      title?: string;
      prompt: string;
      speakText: string;
      target: number;
      display: "columns" | "pictures";
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      /**
       * "Compare Displays" (Level 3 Week 4 Lesson 3): a second class's results in another kind of graph,
       * beside the first; `title` names the first graph and `comparedCategoryId` the category asked about.
       */
      title?: string;
      secondDisplay?: { title: string; display: "columns" | "pictures"; categories: Array<{ id: string; label: string; color: string; count: number }> };
      comparedCategoryId?: string;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 4 — many-to-one data displays with a KEY (AC9M4ST01).
      // Each symbol stands for keyUnits data points (e.g. 1 star = 2 students),
      // so rows can include a half symbol. "read": how many does a row show;
      // "calc": total from symbols x key; "compare": how many more; "build": add
      // whole symbols (each = keyUnits) until every row matches its frequency.
      kind: "statisticaPictograph";
      /** Level 4: the graph's title, drawn above it (L4-ST-03). */
      title?: string;
      mode: "read" | "calc" | "compare" | "build";
      prompt: string;
      speakText: string;
      target: number;
      keyUnits: number;
      unitNoun: string;
      // One symbol shape drawn for every row (a many-to-one display uses a single
      // repeated symbol); rows differ by count, and cat.color tints each row.
      symbolLabel: string;
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      sourceFrequencies?: Array<{ label: string; count: number }>;
      hideBuildTargets?: boolean;
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 4 — describe the distribution of a data set (AC9M4ST02):
      // where data is concentrated, its overall shape, and variation/spread.
      // "compare"/"variation" show two data sets side by side. A column display
      // plus a multiple-choice judgement about the distribution.
      kind: "statisticaShape";
      /** Level 4: the graph's title, drawn above it (L4-ST-03). */
      title?: string;
      /** "investigateAgain" (Level 4 W6 L2): the same survey in two classes, compared side by side. */
      mode: "concentrated" | "spread" | "variation" | "compare" | "investigateAgain";
      prompt: string;
      speakText: string;
      target: number;
      display: "columns";
      categories: Array<{ id: string; label: string; color: string; count: number }>;
      categoriesB?: Array<{ id: string; label: string; color: string; count: number }>;
      setLabelA?: string;
      setLabelB?: string;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 5 — line graph of change over time (AC9M5ST02). The
      // x-axis is an ordered sequence (times of day, days, months) and the
      // y-axis a numerical quantity. "read" = value at a point; "trend" =
      // rose/fell/steady between points; "infer" = when it peaked / a
      // conclusion the data supports.
      kind: "statisticaLineGraph";
      /** "change": how much the value changed between two times, typed (Level 5). */
      mode: "read" | "trend" | "infer" | "change";
      prompt: string;
      speakText: string;
      target: number;
      unit: string;
      yLabel: string;
      color: string;
      points: Array<{ label: string; value: number }>;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 5 — visually choose, compare and design displays for
      // a stated purpose (AC9M5ST01/ST02).
      kind: "statisticaDisplayStudio";
      mode: "guide" | "match" | "compare" | "design";
      scene?: "intro";
      prompt: string;
      speakText: string;
      target: number;
      question: string;
      purpose: string;
      data: {
        labels: string[];
        values: number[];
        unit: string;
      };
      displayOptions: Array<"line" | "column" | "table">;
      correctDisplay: "line" | "column" | "table";
      guideItems?: Array<{
        title: string;
        body: string;
        display?: "line" | "column" | "table";
      }>;
      titleOptions?: Array<{ id: string; label: string }>;
      correctTitleId?: string;
      reasonOptions?: Array<{ id: string; label: string }>;
      correctReasonId?: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 6 — analyse evidence behind media claims and critique
      // misleading representations (AC9M6ST02). Students must read or calculate
      // from the displayed data before judging the method or conclusion.
      kind: "statisticaMediaAnalysis";
      mode: "calculate" | "compare" | "method" | "conclusion" | "distortion" | "quantify" | "repair" | "defend";
      prompt: string;
      speakText: string;
      target: number;
      claim: string;
      data: {
        title: string;
        labels: string[];
        values: number[];
        unit: string;
        visualMultipliers?: number[];
        source?: { labels: string[]; values: number[] };
      };
      display: "columns" | "table" | "pictograph" | "selected" | "parts";
      axisMin?: number;
      sample?: string;
      method?: string;
      evidenceNote?: string;
      options: Array<{ id: string; label: string }>;
      correctOptionIds: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Statistica Level 4 — guided statistical investigation (AC9M4ST03). The
      // student picks one of three survey questions, predicts an outcome, sees
      // the (pre-rolled) class data, builds the column graph to match it, then
      // answers an analysis question about their own chosen data set. One card
      // walks the whole design -> represent -> analyse cycle.
      kind: "statisticaInvestigation";
      prompt: string;
      speakText: string;
      target: number;
      // How much each +/- tap adds when building (default 1). Every count must
      // be a multiple of it so bars can reach their exact frequency.
      buildStep?: number;
      surveys: Array<{
        id: string;
        question: string;
        unit: string;
        categories: Array<{ id: string; label: string; color: string; count: number }>;
        // Two or three analysis questions asked in turn about this data set.
        analyses: Array<{
          prompt: string;
          speak: string;
          options: Array<{ id: string; label: string }>;
          correctOptionIds: string[];
        }>;
      }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 6 · W3-4 — Four-quadrant Cartesian plane (AC9M6SP02). Signed ordered
      // pairs on an 8x8 grid (-4..4 each axis), origin centred. Plot/read points,
      // name quadrants, and reason about how coordinates change across the axes.
      kind: "starpathCartesian";
      mode: "plot" | "read" | "quadrant" | "reason" | "changeWhich" | "crossAxis" | "reverse";
      render: "tap" | "options";
      prompt: string;
      speakText: string;
      target: number;
      range: number;
      points?: Array<{ id: string; x: number; y: number; kind: "star" | "rover" | "goal" | "dot" }>;
      answer?: { x: number; y: number };
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 5 · W4-5 — Coordinates. A first-quadrant plane (origin bottom-left,
      // x across then y up). Plot/read ordered pairs, diagnose coordinate errors,
      // and move a rover with coordinate changes or command sequences.
      kind: "starpathCoordinate";
      buildAxes?: boolean;
      mode: "order" | "origin" | "plot" | "read" | "error" | "move" | "moveAxis" | "follow" | "commands" | "route";
      render: "tap" | "options" | "commands";
      prompt: string;
      speakText: string;
      target: number;
      bounds: { x: number; y: number };
      points?: Array<{ id: string; x: number; y: number; kind: "star" | "rover" | "goal" | "dot"; label?: string }>;
      answer?: { x: number; y: number };
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      start?: { x: number; y: number };
      goal?: { x: number; y: number };
      blocked?: Array<{ x: number; y: number }>;
      givenCommands?: Array<"right" | "left" | "up" | "down">;
      maxSteps?: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 5 · W6-7 — Transformations. A figure on the grid is translated,
      // reflected across a line, or rotated about a centre. Interactions: tap
      // where a marked point maps to, or judge/describe/classify a transformation.
      kind: "starpathTransform";
      expectedShape?: Array<{ x: number; y: number }>;
      mode: "translate" | "describe" | "check" | "reflect" | "rotate" | "compare" | "sequence" | "order" | "chain" | "symmetry" | "twoWays";
      render: "tap" | "options";
      prompt: string;
      speakText: string;
      target: number;
      bounds: { x: number; y: number };
      shape: Array<{ x: number; y: number }>;
      image?: Array<{ x: number; y: number }>;
      line?: { axis: "vertical" | "horizontal"; at: number };
      centre?: { x: number; y: number };
      /** Clockwise degrees: 90 a quarter turn, 180 a half turn, 270 a quarter turn anticlockwise. */
      rotation?: 90 | 180 | 270;
      markStart?: { x: number; y: number };
      answer?: { x: number; y: number };
      options?: Array<{ id: string; label: string }>;
      correctOptionIds?: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 6 independent assessment interaction. These payloads are authored
      // separately from lesson and weekly-quiz generators.
      kind: "starpathLevel6Assessment";
      mode: "diagnose" | "crossSectionProfile" | "coordinatePlot" | "transformChain" | "tessellationRule";
      prompt: string;
      speakText: string;
      target: number;
      contextLabel: string;
      range?: number;
      start?: { x: number; y: number };
      targetPoints?: Array<{ x: number; y: number }>;
      operations?: Array<
        | { kind: "translate"; label: string; dx: number; dy: number }
        | { kind: "rotate90" | "reflectX" | "reflectY"; label: string }
      >;
      profileAnswer?: [number, number, number];
      ruleAnswer?: { across: number; down: number; quarterTurns: number };
      options?: Array<{ id: string; label: string }>;
      correctOptionId?: string;
      feedback: { correct: string; wrong: string };
    }
  | StarpathObjectTask
  | StarpathGroundAssessmentTask
  | {
      kind: "starpathShapeMatch";
      prompt: string;
      speakText: string;
      target: number;
      targetShape: StarpathShape;
      /** The shape is found from its name or a clue: no silhouette to match, and option speakers say "Shape 1", not the name. */
      nameOnly?: boolean;
      options: Array<{
        id: string;
        shape: StarpathShape;
        colour: string;
        scale: number;
        rotation?: number;
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeCompare";
      prompt: string;
      speakText: string;
      target: number;
      left: {
        shape: StarpathShape;
        colour: string;
        scale: number;
        rotation: number;
      };
      right: {
        shape: StarpathShape;
        colour: string;
        scale: number;
        rotation: number;
      };
      answer: "same" | "different";
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeSort";
      prompt: string;
      speakText: string;
      target: number;
      shape: "circle" | "triangle" | "square" | "rectangle";
      colour: string;
      scale: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeScene";
      prompt: string;
      speakText: string;
      target: number;
      targetShape: "circle" | "triangle" | "square" | "rectangle";
      correctObjectId: string;
      /** The 4 objects to show. Defaults to planet/flag/window/door when omitted. */
      objects?: string[];
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathObjectShape";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      targetShape: "circle" | "triangle" | "square" | "rectangle";
      options: Array<{
        id: string;
        shape: StarpathShape;
        colour: string;
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeName";
      prompt: string;
      speakText: string;
      target: number;
      shape: "circle" | "triangle" | "square" | "rectangle";
      options: Array<{ id: string; name: "circle" | "triangle" | "square" | "rectangle" }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeTapAll";
      prompt: string;
      speakText: string;
      target: number;
      targetShape: "circle" | "triangle" | "square" | "rectangle";
      items: Array<{
        id: string;
        shape: "circle" | "triangle" | "square" | "rectangle";
        colour: string;
      }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathOddOneOut";
      prompt: string;
      speakText: string;
      target: number;
      /** Read-aloud on the options would say "circle, circle, square": give no speaker and a neutral label. */
      silentOptions?: boolean;
      options: Array<{
        id: string;
        shape: StarpathShape;
        colour: string;
      }>;
      oddOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathCollectMission";
      prompt: string;
      speakText: string;
      target: number;
      requests: Array<{ shape: "circle" | "triangle" | "square" | "rectangle"; count: number }>;
      items: Array<{
        id: string;
        shape: "circle" | "triangle" | "square" | "rectangle";
        colour: string;
      }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathFinishPicture";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      missingPieceId: string;
      options: Array<{
        id: string;
        shape: "circle" | "triangle" | "square" | "rectangle";
        colour: string;
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeBuilder";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      mode: "guided" | "copy" | "challenge" | "free";
      requiredPieceIds: string[];
      options: Array<{
        id: string;
        pieceId: string | null;
        shape: "circle" | "triangle" | "square" | "rectangle";
        colour: string;
      }>;
      minimumPieces: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathBuildShapeIdentify";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      targetShapes: Array<"circle" | "triangle" | "square" | "rectangle">;
      options: Array<"circle" | "triangle" | "square" | "rectangle">;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathBuildMatch";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      /** The match has no swap; each near miss draws one piece as another shape. */
      options: Array<{ id: string; objectId: string; swap: { pieceId: string; shape: "circle" | "triangle" | "square" | "rectangle" } | null }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathSpaceMuseum";
      prompt: string;
      speakText: string;
      target: number;
      criterion: {
        type: "contains" | "most";
        shape: "circle" | "triangle" | "square" | "rectangle";
      };
      options: Array<{ id: string; objectId: string }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathFamilySort";
      prompt: string;
      speakText: string;
      target: number;
      bins: Array<StarpathShape>;
      items: Array<{
        id: string;
        shape: StarpathShape;
        colour: string;
        scale: number;
      }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathWhatChanged";
      prompt: string;
      speakText: string;
      target: number;
      before: { shape: StarpathShape; colour: string; scale: number };
      after: { shape: StarpathShape; colour: string; scale: number };
      answer: "colour" | "size" | "shape";
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeDisguise";
      mode: "hologram" | "turntable" | "match";
      prompt: string;
      speakText: string;
      target: number;
      shape: StarpathShape;
      colour: string;
      scale: number;
      rotation: number;
      options: Array<{
        id: string;
        shape: StarpathShape;
        colour: string;
        scale: number;
        rotation: number;
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeFaceOff";
      mode: "close-pair" | "similarity" | "difference";
      prompt: string;
      speakText: string;
      target: number;
      left: {
        shape: StarpathShape;
        colour: string;
        scale: number;
        rotation: number;
      };
      right: {
        shape: StarpathShape;
        colour: string;
        scale: number;
        rotation: number;
      };
      options: Array<{ id: string; label: string }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathMysteryShape";
      mode: "clue-decoder" | "elimination" | "label-repair";
      prompt: string;
      speakText: string;
      target: number;
      clues: string[];
      options: Array<{
        id: string;
        shape: StarpathShape;
        label: string;
        colour: string;
        rotation: number;
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      kind: "starpathShapeSprint";
      prompt: string;
      speakText: string;
      target: number;
      targetShape: "circle" | "triangle" | "square" | "rectangle";
      /** How long the speed round runs, in seconds. */
      seconds: number;
      items: Array<{
        id: string;
        shape: "circle" | "triangle" | "square" | "rectangle";
        colour: string;
      }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Find It — tap the object that matches a positional clue.
      kind: "starpathPositionFind";
      prompt: string;
      speakText: string;
      target: number;
      anchorObject: string;
      placements: Array<{
        id: string;
        object: string;
        relation: "above" | "below" | "beside" | "in-front" | "behind" | "inside";
        side?: "left" | "right";
      }>;
      correctId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Say Where — read a scene and pick the position word.
      kind: "starpathPositionWord";
      prompt: string;
      speakText: string;
      target: number;
      anchorObject: string;
      subjectObject: string;
      relation: "above" | "below" | "beside" | "in-front" | "behind" | "inside";
      side?: "left" | "right";
      options: Array<{
        id: string;
        relation: "above" | "below" | "beside" | "in-front" | "behind" | "inside";
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Place It — drag an object into the correct position around an anchor.
      kind: "starpathPositionPlace";
      prompt: string;
      speakText: string;
      target: number;
      anchorObject: string;
      moverObject: string;
      relation: "above" | "below" | "beside" | "in-front" | "behind" | "inside";
      slots: Array<"above" | "below" | "beside" | "in-front" | "behind" | "inside">;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Which Picture — choose the mini-scene that matches the clue.
      kind: "starpathPositionPicture";
      prompt: string;
      speakText: string;
      target: number;
      options: Array<{
        id: string;
        anchorObject: string;
        subjectObject: string;
        relation: "above" | "below" | "beside" | "in-front" | "behind" | "inside";
        side?: "left" | "right";
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Follow the Clues — one positional instruction at a time in one scene.
      kind: "starpathPositionSequence";
      prompt: string;
      speakText: string;
      target: number;
      anchorObject: string;
      placements: Array<{
        id: string;
        object: string;
        relation: "above" | "below" | "beside" | "in-front" | "behind" | "inside";
        side?: "left" | "right";
      }>;
      steps: Array<{ instruction: string; speakText: string; targetId: string }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Follow a sequence of directions to move a traveller across a grid.
      kind: "starpathDirectionPath";
      prompt: string;
      speakText: string;
      target: number;
      cols: number;
      rows: number;
      object: string;
      start: { r: number; c: number };
      goal?: { r: number; c: number; object: string; reveal?: boolean };
      steps: Array<{ direction: "up" | "down" | "left" | "right"; instruction: string; speakText: string }>;
      /** Journey styling: leave a glowing trail through visited cells. */
      trail?: boolean;
      /** Stars collected as the traveller passes through these cells. */
      collectibles?: Array<{ r: number; c: number }>;
      /** Grid backdrop theme. Defaults to "space". */
      surface?: "space" | "planet";
      feedback: { correct: string; wrong: string };
    }
  | {
      // Choose the direction that moves a traveller from one cell to another.
      kind: "starpathDirectionChoice";
      prompt: string;
      speakText: string;
      target: number;
      cols: number;
      rows: number;
      object: string;
      from: { r: number; c: number };
      to: { r: number; c: number };
      /** When set, the destination shows this object (reach-the-goal framing). */
      goalObject?: string;
      options: Array<{ id: string; direction: "up" | "down" | "left" | "right" }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W5 — Shape Workshop. Construct shapes on a point grid, repair
      // a missing edge, or compare two completed constructions.
      kind: "starpathShapeWorkshop";
      mode: "construct" | "repair" | "compare";
      prompt: string;
      speakText: string;
      target: number;
      shapeLabel: string;
      orientationConstraint?: "oblique";
      constructionRule?: "polygon" | "square" | "rectangle" | "oblong" | "parallel-pair" | "two-parallel-pairs";
      points: Array<{ r: number; c: number }>;
      missingEdgeIndex?: number;
      /** Level 1 lessons: guided construction may go either way around from the start. */
      eitherDirection?: boolean;
      /** Level 1 lessons: build on the open 25-star grid with only the start drawn, as in the quiz. */
      freeGrid?: boolean;
      /** Level 1: each star is a button a keyboard or screen reader can reach and press. */
      keyboardPoints?: boolean;
      secondShape?: {
        label: string;
        points: Array<{ r: number; c: number }>;
      };
      options?: Array<{ id: string; label: string }>;
      correctOptionId?: string;
      presentation?: "assessment";
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W4 — Shape Spotter. Tap every everyday object of the requested
      // shape in a set; advances through shape families like the Shape Hunt.
      kind: "starpathObjectSpotter";
      prompt: string;
      speakText: string;
      target: number;
      objects: Array<{ id: string; objectId: string }>;
      hunts: Array<{ shape: StarpathShape; count: number }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W4 — Same or Different. Compare two everyday objects by shape.
      kind: "starpathObjectCompare";
      mode: "sameDiff" | "whatSame";
      prompt: string;
      speakText: string;
      target: number;
      left: string;
      right: string;
      options: Array<{ id: string; label: string }>;
      correctOptionId: string;
      presentation?: "assessment";
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W4 — Shape Match. Pair objects that share a shape to clear the
      // board. "open" shows every card; "memory" starts them face-down.
      kind: "starpathObjectMatch";
      mode?: "open" | "memory";
      prompt: string;
      speakText: string;
      target: number;
      objects: Array<{ id: string; objectId: string }>;
      presentation?: "assessment";
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W3 — Shape Hunt. A picture built from many familiar shapes;
      // find and tally every shape of each requested kind. Self-grading: the
      // round advances as each shape's full count is found.
      kind: "starpathShapeHunt";
      prompt: string;
      speakText: string;
      target: number;
      sceneId: string;
      hunts: Array<{ shape: StarpathShape; count: number }>;
      /** Hide the count while hunting; once every shape is found the child types how many. */
      askCount?: boolean;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W2 — Classify shapes by a shared feature (round vs straight,
      // corners, number of sides). Single-answer MCQ so it grades in quizzes.
      kind: "starpathShapeClassify";
      mode: "belongs" | "rule" | "reclassify";
      prompt: string;
      speakText: string;
      target: number;
      specimens: Array<{ id: string; shape: StarpathSortShape; colour: string; scale: number }>;
      options: Array<{ id: string; label: string }>;
      correctOptionId: string;
      presentation?: "assessment";
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W2 Lessons 2-3 (L1-18): drag the shapes into hoops by a rule. "choose" first picks
      // the rule to sort by (Make Your Own Rule); with two rules the set is sorted, then re-sorted.
      // Level 2 (L2-SP-01) sorts its own shapes ("sort": one rule, no choosing), drawn as Level 2 shapes.
      kind: "starpathHoopSort";
      mode: "choose" | "resort" | "sort";
      prompt: string;
      speakText: string;
      target: number;
      shapes: Array<{ id: string; shape: StarpathSortShape | StarpathLevel2ShapeId; colour: string }>;
      /** "level2": the shapes are Level 2 shapes (pentagon, hexagon, trapezium) drawn as Level 2 draws them. */
      art?: "level2";
      rules: Array<{ id: string; label: string; hoops: Array<{ id: string; label: string; color: string }>; groupOf: Record<string, string> }>;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W4 — Objects and Views. Match an object to a picture, or pick
      // the view seen from the front/top. Options render a shape or an object.
      kind: "starpathViewpoint";
      mode: "match" | "viewpoint" | "bestview";
      prompt: string;
      speakText: string;
      target: number;
      objectId: string;
      viewpoint?: "front" | "top" | "side";
      options: Array<{
        id: string;
        render: "object" | "shape";
        objectId?: string;
        shape?: StarpathShape;
        label: string;
      }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W5 — Direction Words. Facing-aware: turn left/right from a
      // stated facing, or read which move a traveller made. Single-answer MCQ.
      kind: "starpathTurnMove";
      mode: "face" | "turn" | "describe";
      prompt: string;
      speakText: string;
      target: number;
      object: string;
      facing: "up" | "down" | "left" | "right";
      turn?: "left" | "right";
      options: Array<{ id: string; direction?: "up" | "down" | "left" | "right"; label: string }>;
      correctOptionId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W6 — Route debugger. One step in an ordered route is wrong;
      // tap the broken step. Single-answer MCQ over the step chips.
      kind: "starpathRouteDebug";
      prompt: string;
      speakText: string;
      target: number;
      cols: number;
      rows: number;
      object: string;
      start: { r: number; c: number };
      goal: { r: number; c: number; object: string };
      steps: Array<{ id: string; direction: "up" | "down" | "left" | "right" }>;
      wrongStepId: string;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W6 — Give the Route. Compose an ordered sequence of moves that
      // carries the traveller from start to goal. Self-grading: the built path
      // must land on the goal without leaving the grid.
      kind: "starpathRouteBuild";
      mode: "build" | "record" | "improve" | "mission";
      prompt: string;
      speakText: string;
      target: number;
      cols: number;
      rows: number;
      object: string;
      start: { r: number; c: number };
      goal: { r: number; c: number; object: string };
      palette: Array<"up" | "down" | "left" | "right">;
      preset?: Array<"up" | "down" | "left" | "right">;
      blocked?: Array<{ r: number; c: number }>;
      checkpoints?: Array<{ r: number; c: number; object: string }>;
      /** Level 1 Week 8: shape landmarks on the map; the goal is one of them and is not highlighted. */
      shapeLandmarks?: Array<{ r: number; c: number; shape: StarpathShape }>;
      missionRule?: string;
      singleAttempt?: boolean;
      maxSteps: number;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W8 Lesson 3 (L1-17): two routes from the rover to the goal; which is shorter?
      kind: "starpathRouteCompare";
      prompt: string;
      speakText: string;
      target: number;
      cols: number;
      rows: number;
      object: string;
      start: { r: number; c: number };
      goal: { r: number; c: number; object: string };
      routes: [Array<"up" | "down" | "left" | "right">, Array<"up" | "down" | "left" | "right">];
      /** 0 for Route A, 1 for Route B. */
      shorter: 0 | 1;
      feedback: { correct: string; wrong: string };
    }
  | {
      // Level 1 · W6 — Translate a displayed trail into ordered directions so
      // another explorer can follow the exact communicated route.
      kind: "starpathRouteRecord";
      prompt: string;
      speakText: string;
      target: number;
      cols: number;
      rows: number;
      object: string;
      start: { r: number; c: number };
      goal: { r: number; c: number; object: string };
      route: Array<"up" | "down" | "left" | "right">;
      feedback: { correct: string; wrong: string };
    }
) & {
  difficulty?: Difficulty;
  /**
   * One step of a sequence that must be shown in order, such as "decide the measurement, then solve it
   * for the same garden" (Level 5 Measurelands Week 5 Lesson 3), or a slot the lesson's own rotation
   * places (Level 5 Week 8 park missions): the lesson never skips it as a repeat.
   */
  inSequence?: boolean;
};
