import type { CurriculumCode, Lesson, WeekPlan } from "./year1";
import type { LessonActivity } from "./types";

export type PatternPeaksYearLabel = "Year 3" | "Year 4" | "Year 5" | "Year 6";

export type PatternPeaksLessonConceptIntro = {
  term: string;
  title: string;
  meaning: string;
  example: string;
  exampleExplanation: string;
  factorModel?: {
    product: number;
    pairs: Array<[number, number]>;
    nonFactor: number;
  };
  multipleModel?: {
    base: number;
    multipliers: number[];
    nonMultiple: number;
  };
};

type LessonSeed = { title: string; focus: string; mechanic: string; curriculum: CurriculumCode[] };
type WeekSeed = { topic: string; purpose: string; lessons: [LessonSeed, LessonSeed, LessonSeed] };

const lesson = (title: string, focus: string, mechanic: string, ...curriculum: CurriculumCode[]): LessonSeed => ({ title, focus, mechanic, curriculum });

const level3Seeds: WeekSeed[] = [
  {
    topic: "Spot Patterns",
    purpose: "Notice, describe and explain how doubling and halving sequences change.",
    lessons: [
      lesson("What Changes?", "Follow a repeated doubling or halving algorithm and describe the emerging pattern.", "Pattern scanner", "AC9M3N07"),
      lesson("Double or Halve", "Apply repeated doubling or halving steps to investigate a number sequence.", "Crystal chain", "AC9M3N07"),
      lesson("Find the Broken Step", "Debug a repeated-operation algorithm by locating and repairing an incorrect output.", "Fault finder", "AC9M3N07"),
    ],
  },
  {
    topic: "Multiples and Number Algorithms",
    purpose: "Follow and create algorithms that investigate odd and even numbers and multiples of 2, 3, 5 and 10.",
    lessons: [
      lesson("Follow the Multiples", "Follow an algorithm to generate and continue multiples of 2, 3, 5 or 10.", "Sequence bridge", "AC9M3N07"),
      lesson("Odd or Even Path", "Follow a decision algorithm that sends odd and even numbers along different paths.", "Missing rune slots", "AC9M3N07"),
      lesson("Create and Check an Algorithm", "Apply and debug a sequence of steps used to investigate numbers.", "Pattern forge", "AC9M3N07"),
    ],
  },
  {
    topic: "Rules and Function Machines",
    purpose: "Connect a simple operation rule with its inputs, outputs and sequence.",
    lessons: [
      lesson("Inputs and Outputs", "Follow an operation algorithm and record its output for several inputs.", "Function machine", "AC9M3N07"),
      lesson("Discover the Rule", "Infer and check a consistent algorithm from several input-output pairs.", "Rule decoder", "AC9M3N07"),
      lesson("Build a Rule Machine", "Create and test a one-step algorithm that produces specified outputs.", "Machine builder", "AC9M3N07"),
    ],
  },
  {
    topic: "Inverse Relationships",
    purpose: "Use inverse operations to connect facts and check results.",
    lessons: [
      lesson("Addition and Subtraction", "Explain with a model how addition and subtraction undo each other.", "Inverse portals", "AC9M3A01"),
      lesson("Related Multiplication Facts", "Connect known multiplication facts for 3, 4, 5 and 10 with related division facts.", "Fact-family vault", "AC9M3A03"),
      lesson("Check with the Inverse", "Select and apply an inverse operation to verify a calculated answer.", "Balance check", "AC9M3A01", "AC9M3A03"),
    ],
  },
  {
    topic: "Equivalent Number Sentences",
    purpose: "Partition numbers and generate different number sentences with the same value.",
    lessons: [
      lesson("Balance Both Sides", "Decide whether two additive number sentences represent equal values.", "Equation scales", "AC9M3A01"),
      lesson("True or False?", "Test and explain equivalence without treating equals as an answer cue.", "Truth gates", "AC9M3A01"),
      lesson("Make an Equivalent Sentence", "Partition a number to create a different but equivalent additive sentence.", "Equation builder", "AC9M3A01"),
    ],
  },
  {
    topic: "Find the Unknown",
    purpose: "Use inverse reasoning and known facts to determine missing values.",
    lessons: [
      lesson("Missing Addends", "Find an unknown part in addition and subtraction number sentences.", "Hidden-rune equations", "AC9M3A01"),
      lesson("Missing Fact Values", "Use known multiplication and related division facts to find a missing value.", "Fact lock", "AC9M3A03"),
      lesson("Explain the Unknown", "Choose a strategy and justify why the missing value makes the sentence true.", "Reasoning chamber", "AC9M3A01", "AC9M3A03"),
    ],
  },
  {
    topic: "Properties and Structure",
    purpose: "Use patterns in known facts to calculate efficiently with larger numbers.",
    lessons: [
      lesson("Patterns in Addition Facts", "Use addition and subtraction facts to 20 to derive efficient calculations with larger numbers.", "Fact ladder", "AC9M3A02"),
      lesson("Multiplication Fact Patterns", "Recognise and explain patterns in the 3, 4, 5 and 10 multiplication facts.", "Array observatory", "AC9M3A03"),
      lesson("Use the Next Fact", "Use a known multiplication fact to calculate the next fact by adding one equal group.", "Fact stepper", "AC9M3A03"),
    ],
  },
  {
    topic: "Pattern Investigation",
    purpose: "Apply, compare and justify pattern and inverse reasoning in an investigation.",
    lessons: [
      lesson("Plan and Test", "Plan a number algorithm and record the resulting values systematically.", "Investigation board", "AC9M3N07"),
      lesson("Compare Two Rules", "Compare two algorithms and explain where their outputs differ or coincide.", "Dual-rule race", "AC9M3A03", "AC9M3N07"),
      lesson("Justify and Diagnose", "Evaluate a claim, identify its error and support a correction with evidence.", "Pattern trial", "AC9M3A01", "AC9M3A02", "AC9M3A03", "AC9M3N07"),
    ],
  },
];

// ACARA Mathematics Curriculum F-6 v9: AC9M4A01 and AC9M4A02.
const level4Seeds: WeekSeed[] = [
  {
    topic: "Equality and Balance",
    purpose: "Interpret the equals sign relationally and decide whether additive equations remain balanced.",
    lessons: [
      lesson("What Does Equal Mean?", "Interpret equals as a relationship between two values rather than an answer prompt.", "Twin-pan equality lab", "AC9M4A01"),
      lesson("Balance Both Sides", "Compare both sides of additive equations and restore equality after one side changes.", "Mountain balance bridge", "AC9M4A01"),
      lesson("True, False or Repair", "Test additive equations, identify false relationships and repair one value.", "Truth beacon network", "AC9M4A01"),
    ],
  },
  {
    topic: "Addition Unknowns",
    purpose: "Find unknown addends in different equation positions by using relational and inverse reasoning.",
    lessons: [
      lesson("Find the Missing Addend", "Determine an unknown addend by connecting the whole and known part.", "Hidden crystal sum", "AC9M4A01"),
      lesson("Unknowns Move Around", "Solve equations when the addition unknown appears in different positions.", "Sliding rune equation", "AC9M4A01"),
      lesson("Prove the Missing Value", "Use substitution or an inverse to prove that an unknown makes both sides equal.", "Proof pedestal", "AC9M4A01"),
    ],
  },
  {
    topic: "Subtraction Unknowns",
    purpose: "Use part-part-whole and inverse relationships to solve and explain subtraction equations.",
    lessons: [
      lesson("Missing Parts", "Model subtraction equations and determine an unknown part or unknown whole.", "Split-stone model", "AC9M4A01"),
      lesson("Undo with Addition", "Transform subtraction unknowns into related addition equations and solve efficiently.", "Inverse cable lift", "AC9M4A01"),
      lesson("Diagnose the Difference", "Analyse an incorrect subtraction equation and explain the misunderstood relationship.", "Difference fault console", "AC9M4A01"),
    ],
  },
  {
    topic: "Equivalent Additive Equations",
    purpose: "Use commutative and associative structure to construct equivalent additive equations.",
    lessons: [
      lesson("Reorder Without Changing", "Apply commutativity and explain why reordering addends preserves the total.", "Commutative cable cars", "AC9M4A01"),
      lesson("Regroup the Parts", "Regroup three or more addends to simplify a calculation while preserving value.", "Associative climbing holds", "AC9M4A01"),
      lesson("Build an Equivalent Equation", "Construct a different addition or subtraction expression with the same value.", "Equation forge", "AC9M4A01"),
    ],
  },
  {
    topic: "Multiplication Fact Patterns",
    purpose: "Represent and explain multiplication facts to 10 x 10 and their related division facts.",
    lessons: [
      // L4-PP-01: the lesson shows arrays, never a times-table grid, so it is named for the array.
      lesson("Read the Array", "Use arrays to read facts, turn them around and find related products.", "Illuminated array", "AC9M4A02"),
      lesson("Connect Related Facts", "Derive unfamiliar facts by doubling, halving or using a nearby known fact.", "Fact-link climbing wall", "AC9M4A02"),
      lesson("Reveal the Division Facts", "Use a known product to state and explain its related division facts.", "Reversible array gate", "AC9M4A02"),
    ],
  },
  {
    topic: "Derive Harder Facts",
    purpose: "Use known facts and properties to derive efficient strategies for 6, 7, 8 and 9 facts.",
    lessons: [
      lesson("Double to Build Sixes", "Use threes facts and doubling to derive and explain connected sixes facts.", "Doubling crystal tower", "AC9M4A02"),
      lesson("Split to Build Sevens", "Partition sevens into useful facts and represent the reasoning with arrays.", "Split-array workshop", "AC9M4A02"),
      lesson("Ten Times Minus One", "Derive nines facts from tens facts by subtracting one equal group.", "Nine-step summit trail", "AC9M4A02"),
    ],
  },
  {
    topic: "Efficient Fact Strategies",
    purpose: "Select and apply multiplication fact strategies to larger calculations without a calculator.",
    lessons: [
      lesson("Choose the Best Known Fact", "Compare known-fact pathways and select the most efficient calculation route.", "Strategy route planner", "AC9M4A02"),
      lesson("Scale Facts Up", "Extend basic facts to larger multiples using place value and explain the connection.", "Fact scaling telescope", "AC9M4A02"),
      lesson("Mental Strategy Challenge", "Solve larger calculations mentally and justify the fact relationship used.", "No-calculator ascent", "AC9M4A02"),
    ],
  },
  {
    topic: "Equation Expedition",
    purpose: "Integrate additive unknowns and multiplication fact structure in a reasoning investigation.",
    lessons: [
      lesson("Follow the Clues", "Combine equation clues and multiplication facts to determine connected unknowns.", "Equation clue map", "AC9M4A01", "AC9M4A02"),
      lesson("Compare Two Strategies", "Evaluate two valid strategies and explain which is more efficient here.", "Dual-path strategy race", "AC9M4A01", "AC9M4A02"),
      lesson("Defend the Solution", "Diagnose a flawed solution and support the corrected equation with evidence.", "Summit reasoning tribunal", "AC9M4A01", "AC9M4A02"),
    ],
  },
];

// ACARA Mathematics Curriculum F-6 v9: AC9M5A01, AC9M5A02 and AC9M5N10.
const level5Seeds: WeekSeed[] = [
  {
    topic: "Multiplication and Division Families",
    purpose: "Recognise multiplication and division as inverse operations and develop connected families of number facts.",
    lessons: [
      lesson("Related Division Facts", "Derive division facts from a known multiplication fact.", "Fact-family trail", "AC9M5A01"),
      lesson("Check with Multiplication", "Use multiplication to check a division and explain the inverse relationship.", "Inverse bridge", "AC9M5A01"),
      lesson("Use and Repair a Fact Family", "Use fact families in equal-group problems and repair a reversed division.", "Fact evidence board", "AC9M5A01"),
    ],
  },
  {
    topic: "Extend and Use Fact Families",
    purpose: "Use known multiplication and division relationships to extend fact families and solve equal-group problems.",
    lessons: [
      lesson("Scale a Known Fact", "Extend a known fact to a related multiple and derive the inverse division.", "Linked fact stones", "AC9M5A01"),
      lesson("Connect the Inverses", "Check larger division facts using related multiplication.", "Inverse ridge trail", "AC9M5A01"),
      lesson("Apply and Explain", "Apply an extended fact family to grouping and explain a valid inverse relationship.", "Fact-family forge", "AC9M5A01"),
    ],
  },
  {
    topic: "Unknown Multiplicative Parts",
    purpose: "Use inverse relationships to solve for an unknown product, factor, dividend or divisor.",
    lessons: [
      lesson("Unknown Products and Factors", "Distinguish missing products and factors, then choose the inverse needed.", "Factor lock mechanism", "AC9M5A02"),
      lesson("Unknown Dividends and Divisors", "Interpret each division value and determine a missing dividend or divisor.", "Division chamber controls", "AC9M5A02"),
      lesson("Large-Number Inverses", "Use multiplication as the inverse to solve division with larger multiples.", "High-altitude inverse lift", "AC9M5A02"),
    ],
  },
  {
    topic: "Equivalent Multiplicative Equations",
    purpose: "Recognise, test and construct equivalent multiplication and division equations.",
    lessons: [
      lesson("Same Value, Different Form", "Match multiplicative expressions with equal values using relational thinking.", "Equivalent rune matcher", "AC9M5A02"),
      lesson("True or False Relationships", "Judge multiplicative equations and justify each decision with evidence.", "Multiplicative truth gates", "AC9M5A02"),
      lesson("Construct an Equivalent", "Create a different multiplicative expression that preserves a given value.", "Multiplicative equation forge", "AC9M5A02"),
    ],
  },
  {
    topic: "Properties of Multiplication",
    purpose: "Apply commutative and associative properties while recognising division behaves differently.",
    lessons: [
      lesson("Turn the Array", "Show why multiplication is commutative and why reversed division is not.", "Rotating array observatory", "AC9M5A02"),
      lesson("Regroup Three Factors", "Use associativity to regroup three factors and simplify the calculation.", "Factor grouping rig", "AC9M5A02"),
      lesson("Why Division Is Different", "Compare grouped division sequences and explain changing quotients.", "Division branch simulator", "AC9M5A02"),
    ],
  },
  {
    topic: "Distributive Reasoning",
    purpose: "Represent and apply distribution to create equivalent multiplication calculations.",
    lessons: [
      lesson("Split an Array", "Partition an array into useful parts and write the equivalent equation.", "Interactive split array", "AC9M5A02"),
      lesson("Build from Friendly Numbers", "Use a friendly factor to derive a product and record the distribution.", "Friendly-number scaffold", "AC9M5A02"),
      lesson("Find the Hidden Factor", "Use a distributed equation to find an unknown factor or partial product.", "Distributive vault", "AC9M5A02"),
    ],
  },
  {
    topic: "Factors, Multiples and Constraints",
    purpose: "Use factors and multiples as tools to find unknowns satisfying several equation conditions.",
    lessons: [
      lesson("Use Factor Clues", "Use a systematic procedure to find factors and identify every satisfying value.", "Factor clue wall", "AC9M5A02", "AC9M5N10"),
      lesson("Use Multiple Clues", "Generate multiples systematically and interpret the patterns they form.", "Multiple filter machine", "AC9M5N10"),
      lesson("Find All Solutions", "Apply a factor-search algorithm and justify that every solution has been found.", "Solution-set expedition", "AC9M5A02", "AC9M5N10"),
    ],
  },
  {
    topic: "Multiplicative Mystery",
    purpose: "Integrate inverse, property and equivalence reasoning in a connected investigation.",
    lessons: [
      // Factor and divisibility algorithms (AC9M5N10) are taught in Number Nexus Week 4 (PP5-15).
      lesson("Analyse the Evidence", "Use arrays and fact families to reconstruct missing values in a case file.", "Evidence board investigation", "AC9M5A02"),
      lesson("Solve the Connected Equations", "Coordinate equations where each solved unknown informs the next one.", "Linked-equation ascent", "AC9M5A02"),
      lesson("Expose the Flawed Argument", "Identify a misused property and justify a corrected multiplicative argument.", "Solver summit hearing", "AC9M5A02"),
    ],
  },
];

// ACARA Mathematics Curriculum F-6 v9: AC9M6A01, AC9M6A02 and AC9M6A03.
const level6Seeds: WeekSeed[] = [
  {
    topic: "Visually Growing Patterns",
    purpose: "Recognise, represent and use rules that generate visually growing patterns.",
    lessons: [
      lesson("Build the Next Stage", "Analyse visual stages, identify the growth and construct the next stage.", "Growing-tile constructor", "AC9M6A01"),
      lesson("From Picture to Table", "Record a visual pattern in a table and explain the correspondence.", "Pattern capture table", "AC9M6A01"),
      lesson("State and Use the Rule", "Describe a general rule and predict a non-consecutive later stage.", "Rule projection telescope", "AC9M6A01"),
    ],
  },
  {
    topic: "Rational Number Patterns",
    purpose: "Generate and continue fraction and decimal patterns while explaining emerging structure.",
    lessons: [
      lesson("Fraction Sequences", "Continue fraction patterns using equivalent forms where they are needed.", "Fraction ridge trail", "AC9M6A01"),
      lesson("Decimal Sequences", "Generate extended decimal patterns and identify non-consecutive missing terms.", "Decimal crystal chain", "AC9M6A01"),
      lesson("Reverse the Pattern", "Reason backwards to recover a start, missing term or generating rule.", "Reverse-sequence winch", "AC9M6A01"),
    ],
  },
  {
    topic: "Rules Across Representations",
    purpose: "Connect materials, sequences, tables and rules describing the same growing relationship.",
    lessons: [
      lesson("Match Pattern, Table and Rule", "Match a visual pattern, value table and verbal rule representing one relationship.", "Representation alignment deck", "AC9M6A01", "AC9M6A03"),
      lesson("Compare Growth", "Generate values and explain how additive and multiplicative growth differ.", "Dual-rule mountain race", "AC9M6A01", "AC9M6A03"),
      lesson("Transfer the Rule", "Recognise the same rule in a new representation and justify the match.", "Rule transfer portals", "AC9M6A01", "AC9M6A03"),
    ],
  },
  {
    topic: "Function Machines and Algorithms",
    purpose: "Create multi-step input-output algorithms and interpret patterns generated by their rules.",
    lessons: [
      lesson("Follow a Multi-Step Machine", "Execute ordered operations for several inputs and record the output set.", "Programmable function machine", "AC9M6A03"),
      lesson("Discover the Algorithm", "Infer ordered algorithm steps from varied input-output evidence.", "Black-box algorithm lab", "AC9M6A03"),
      lesson("Create and Test a Machine", "Design an algorithm, test edge cases and explain its output pattern.", "Algorithm machine builder", "AC9M6A03"),
    ],
  },
  {
    topic: "Brackets and Operation Order",
    purpose: "Use brackets and operation order to interpret and construct unambiguous equations.",
    lessons: [
      lesson("Why Brackets Matter", "Compare expressions and explain how bracketed grouping changes the value.", "Bracket impact simulator", "AC9M6A02"),
      lesson("Place the Brackets", "Insert brackets to produce a target value and verify the result.", "Bracket placement puzzle", "AC9M6A02"),
      lesson("Construct an Equivalent Expression", "Build a bracketed expression equivalent to a multi-operation expression.", "Expression equivalence forge", "AC9M6A02"),
    ],
  },
  {
    topic: "Complex Unknowns",
    purpose: "Determine unknown values in equations involving brackets and combinations of operations.",
    lessons: [
      lesson("Unknown Inside the Brackets", "Use inverses and operation order to solve an unknown inside grouped operations.", "Nested-rune equation lock", "AC9M6A02"),
      lesson("Unknown on Either Side", "Solve multi-operation equations with an unknown on either side of equality.", "Two-sided equation chamber", "AC9M6A02"),
      lesson("Find Pairs of Unknowns", "Find and justify pairs of natural numbers that make an equation true.", "Paired-solution board", "AC9M6A02"),
    ],
  },
  {
    topic: "The Number Gatekeeper",
    purpose: "Follow, debug and program a gate that routes numbers down branching paths using divisibility decisions.",
    lessons: [
      lesson("Follow the Gate", "Trace a number through the gate and work out which exit it takes.", "Branching gate flowchart", "AC9M6A03"),
      lesson("Debug the Gate", "Find the misrouted number and give the output the gate should have produced.", "Gate fault finder", "AC9M6A03"),
      lesson("Program the Gate", "Design the gate's rule so only the right numbers pass through.", "Gate programming bench", "AC9M6A03"),
    ],
  },
  {
    topic: "Pattern Peaks Summit",
    purpose: "Integrate growing patterns, bracketed equations and algorithms in an investigation.",
    lessons: [
      lesson("Model the Growing Structure", "Represent a structure visually and numerically, then test a general rule.", "Summit structure lab", "AC9M6A01"),
      lesson("Build the Solving Algorithm", "Generate evidence with an algorithm to solve a related bracketed unknown.", "Integrated rule engine", "AC9M6A02", "AC9M6A03"),
      lesson("Defend a Generalisation", "Evaluate a claim, refine its rule and defend the conclusion with evidence.", "Codemaster summit defence", "AC9M6A01", "AC9M6A02", "AC9M6A03"),
    ],
  },
];

const SEEDS: Record<PatternPeaksYearLabel, WeekSeed[]> = {
  "Year 3": level3Seeds,
  "Year 4": level4Seeds,
  "Year 5": level5Seeds,
  "Year 6": level6Seeds,
};

function patternActivities(patternSkill: string, mechanic: string, numericEntryOnly = false): LessonActivity[] {
  const config = (rotationRole: "fast_thinking" | "reasoning" | "apply_create") => ({
    patternSkill,
    mechanic,
    rotationRole,
    lessonStructure: "8_minute_rotation",
  });
  return [
    { activityType: numericEntryOnly ? "typed_response" : "multiple_choice", weight: 1, config: config("fast_thinking") },
    { activityType: numericEntryOnly ? "typed_response" : "multiple_choice", weight: 1, config: config("reasoning") },
    { activityType: "typed_response", weight: 1, config: config("apply_create") },
  ];
}

function buildProgram(yearLabel: PatternPeaksYearLabel, seeds: WeekSeed[]): WeekPlan[] {
  const level = yearLabel.replace("Year ", "");
  return seeds.map((week, weekIndex) => {
    const weekNumber = weekIndex + 1;
    const lessons = week.lessons.map((item, lessonIndex): Lesson => {
      const lessonNumber = lessonIndex + 1;
      const id = `y${level}-algebra-w${weekNumber}-l${lessonNumber}`;
      return {
      id,
      week: weekNumber,
      lesson: lessonNumber,
      title: item.title,
      focus: item.focus,
      activityIdeas: [
        `${item.mechanic}: recognise and respond fluently`,
        `${item.mechanic}: reason from evidence and diagnose`,
        `${item.mechanic}: apply, construct or calculate`,
      ],
      curriculum: item.curriculum,
      activityType: "pattern-peaks",
      config: { realmId: "pattern", mechanic: item.mechanic, implementationStatus: "implemented" },
      activities: patternActivities(
        id,
        item.mechanic,
        yearLabel === "Year 3" && (
          (weekNumber === 1 && lessonNumber === 2) ||
          (weekNumber === 6 && lessonNumber === 1) ||
          (weekNumber === 7 && lessonNumber === 3)
        ) || yearLabel === "Year 4" && (
          (weekNumber === 1 && lessonNumber <= 2) ||
          weekNumber === 2 ||
          weekNumber === 4
        ) || yearLabel === "Year 5" && (
          weekNumber === 5 ||
          (weekNumber === 6 && lessonNumber <= 2) ||
          (weekNumber === 7 && (lessonNumber === 1 || lessonNumber === 3)) ||
          (weekNumber === 8 && lessonNumber === 3)
        ) || yearLabel === "Year 6" && (
          weekNumber === 6 && lessonNumber === 3
        ),
      ),
    };
    });
    return {
      id: `y${level}-algebra-w${weekNumber}`,
      week: weekNumber,
      topic: week.topic,
      curriculum: [...new Set(lessons.flatMap((item) => item.curriculum))],
      lessons,
    };
  });
}

export const PATTERN_PEAKS_PROGRAMS: Record<PatternPeaksYearLabel, WeekPlan[]> = {
  "Year 3": buildProgram("Year 3", level3Seeds),
  "Year 4": buildProgram("Year 4", level4Seeds),
  "Year 5": buildProgram("Year 5", level5Seeds),
  "Year 6": buildProgram("Year 6", level6Seeds),
};

export const PATTERN_PEAKS_SPINES = Object.fromEntries(
  Object.entries(SEEDS).map(([level, seeds]) => [level, seeds.map((week, index) => ({ week: index + 1, topic: week.topic, purpose: week.purpose }))]),
) as Record<PatternPeaksYearLabel, Array<{ week: number; topic: string; purpose: string }>>;

export const PATTERN_PEAKS_SPINE = PATTERN_PEAKS_SPINES["Year 3"];
export const PATTERN_PEAKS_LEVEL3_PROGRAM = PATTERN_PEAKS_PROGRAMS["Year 3"];
export const PATTERN_PEAKS_LEVEL4_PROGRAM = PATTERN_PEAKS_PROGRAMS["Year 4"];
export const PATTERN_PEAKS_LEVEL5_PROGRAM = PATTERN_PEAKS_PROGRAMS["Year 5"];
export const PATTERN_PEAKS_LEVEL6_PROGRAM = PATTERN_PEAKS_PROGRAMS["Year 6"];

const LEVEL4_WEEK4_CONCEPT_INTROS: Record<number, PatternPeaksLessonConceptIntro> = {
  1: {
    term: "Commutative",
    title: "Order can change",
    meaning: "When we add, we can swap the addends and the total stays the same.",
    example: "4 + 7 = 7 + 4",
    exampleExplanation: "Both sides equal 11.",
  },
  2: {
    term: "Associative",
    title: "Grouping can change",
    meaning: "When adding three or more numbers, we can change which pair we add first and keep the same total.",
    example: "(3 + 7) + 5 = 3 + (7 + 5)",
    exampleExplanation: "Both sides equal 15.",
  },
  3: {
    term: "Equivalent",
    title: "Different expressions, same value",
    meaning: "Two calculations are equivalent when they look different but have the same value.",
    example: "8 + 6 = 20 − 6",
    exampleExplanation: "Both sides equal 14.",
  },
};

const LEVEL5_WEEK7_FACTOR_INTRO: PatternPeaksLessonConceptIntro = {
  term: "Factor",
  title: "Factors make exact groups",
  meaning: "Factors are numbers you multiply together to get a product. For example, 3 × 4 = 12, so 3 and 4 are factors of 12. You can check a factor by dividing: it divides the product exactly, with no remainder. Factors come in pairs because each pair multiplies to make the same product.",
  example: "3 × 4 = 12",
  exampleExplanation: "3 and 4 are factors of 12. Both 12 ÷ 3 and 12 ÷ 4 give whole-number answers with no remainder.",
  factorModel: {
    product: 12,
    pairs: [[1, 12], [2, 6], [3, 4]],
    nonFactor: 5,
  },
};

const LEVEL5_WEEK7_MULTIPLE_INTRO: PatternPeaksLessonConceptIntro = {
  term: "Multiple",
  title: "Multiples grow in equal jumps",
  meaning: "A multiple is the product you get when you multiply a number by a whole number. Starting at 0, you can find multiples by repeatedly adding the same number. Multiples continue forever.",
  example: "6 × 4 = 24",
  exampleExplanation: "24 is a multiple of 6 because 6 multiplied by the whole number 4 equals 24. With two clues, both must be true: the only multiple of 6 between 15 and 20 is 18.",
  multipleModel: {
    base: 6,
    multipliers: [0, 1, 2, 3, 4, 5],
    nonMultiple: 25,
  },
};

export function getPatternPeaksLessonConceptIntro(
  yearLabel: PatternPeaksYearLabel,
  week: number,
  lessonNumber: number,
) {
  if (yearLabel === "Year 4" && week === 4) return LEVEL4_WEEK4_CONCEPT_INTROS[lessonNumber];
  if (yearLabel === "Year 5" && week === 7 && lessonNumber === 1) return LEVEL5_WEEK7_FACTOR_INTRO;
  if (yearLabel === "Year 5" && week === 7 && lessonNumber === 2) return LEVEL5_WEEK7_MULTIPLE_INTRO;
  return undefined;
}

function getPatternPeaksWeekPurposes(yearLabel: PatternPeaksYearLabel): Record<number, string> {
  return Object.fromEntries(PATTERN_PEAKS_SPINES[yearLabel].map((week) => [week.week, week.purpose]));
}

export const PATTERN_PEAKS_LEVEL3_WEEK_PURPOSES = getPatternPeaksWeekPurposes("Year 3");

export function getPatternPeaksProgramForYearLabel(yearLabel: string): WeekPlan[] | null {
  return PATTERN_PEAKS_PROGRAMS[yearLabel as PatternPeaksYearLabel] ?? null;
}
