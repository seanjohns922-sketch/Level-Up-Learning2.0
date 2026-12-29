// ── Skill coaching table (rule-based, authored once per skill) ───────────────
// Powers the Lesson Coach Review. Short, positive, actionable lines keyed by a
// "coaching key". Tips stay short, positive, and tied to the current lesson or
// quiz objective. Unknown skills fall back safely.

import {
  STARPATH_LESSON_COACHING,
  STARPATH_LESSON_COACHING_KEYS,
} from "@/data/starpath/coaching";
import { NUMBER_LEVEL5_COACHING, NUMBER_LEVEL5_COACHING_KEYS } from "@/data/number/level5-coaching";

export type SkillCoaching = {
  /** One short rule/strategy ("Coach Tip"). Under 15 words. */
  tip: string;
  /** Positive line when the student did well at this skill. */
  strengthLine?: string;
  /** Gentle "what to focus on" line. */
  focusLine?: string;
  /** A likely lesson-specific misunderstanding for teacher interpretation. */
  misconception?: string;
  /** A concrete lesson-specific next teaching move. */
  teacherAction?: string;
  /** A short intervention or follow-up activity. */
  suggestedPractice?: string;
};

const TABLE: Record<string, SkillCoaching> = {
  pattern_rule: {
    tip: "Check that your rule works for every step in the pattern.",
    strengthLine: "You used pattern rules well today!",
    focusLine: "Test your rule on more than one step.",
  },
  algebra_equation: {
    tip: "Keep both sides equal, then check your solution in the original equation.",
    strengthLine: "You worked carefully with equations!",
    focusLine: "Use the same operation on both sides and check your answer.",
  },
  algebra_expression: {
    tip: "Keep track of each term and check the order of operations.",
    strengthLine: "You worked well with expressions!",
    focusLine: "Identify the terms before combining or evaluating them.",
  },
  algebra_graph: {
    tip: "Read both axes and their scales before interpreting a point.",
    strengthLine: "You connected the graph and its values well!",
    focusLine: "Check the horizontal value first, then the vertical value.",
  },
  // Measurelands — length
  length_compare: {
    tip: "Compare the ends after checking the starts are lined up.",
    strengthLine: "You were great at comparing lengths!",
    focusLine: "Check the starts, then compare the ends.",
  },
  length_order: {
    tip: "Use the shortest and longest objects to anchor your order.",
    strengthLine: "You ordered the lengths really well!",
    focusLine: "Find the shortest first, then build the order.",
  },
  path_measure: {
    tip: "Count each equal path unit once from start to finish.",
    strengthLine: "Nice careful counting along the path!",
    focusLine: "Count every path unit once.",
  },
  // Measurelands — mass
  mass_compare: {
    tip: "Use the scale result, not the object's picture size.",
    strengthLine: "You spotted the heavier objects really well!",
    focusLine: "Check which side of the scale goes down.",
  },
  mass_order: {
    tip: "Order mass by the scale or cube-count result.",
    strengthLine: "You ordered the weights really well!",
    focusLine: "Find the lightest first, then build up.",
  },
  balance: {
    tip: "Equal mass keeps the balance scale level.",
    strengthLine: "You balanced the scales really well!",
    focusLine: "Check whether the scale is level or tilted.",
  },
  duration_compare: {
    tip: "Compare activities by how long they usually take.",
    strengthLine: "You compared durations well!",
    focusLine: "Think about the real activity time.",
  },
  calendar_sequence: {
    tip: "Use the calendar order before choosing what comes next.",
    strengthLine: "You followed the calendar sequence well!",
    focusLine: "Find the anchor day or month first.",
  },
  time_sequence: {
    tip: "Use first, next, and last to build the sequence.",
    strengthLine: "You sequenced the events well!",
    focusLine: "Ask what must happen before the next step.",
  },
  // Number Nexus — Ground
  counting: {
    tip: "Count each one carefully, one at a time.",
    strengthLine: "Great careful counting!",
    focusLine: "Count slowly, one at a time.",
  },
  number_id: {
    tip: "Look closely at the shape of each number.",
    strengthLine: "Great number spotting!",
    focusLine: "Look closely at each number.",
  },
  ordering_numbers: {
    tip: "Start with the smallest, then count up.",
    strengthLine: "Nice ordering of the numbers!",
    focusLine: "Start with the smallest number.",
  },
  place_value: {
    tip: "Check which column the digit is in.",
    strengthLine: "Strong place value work!",
    focusLine: "Check the column carefully.",
  },
  number_line: {
    tip: "Look at the start, end and halfway point.",
    strengthLine: "Nice number line placing!",
    focusLine: "Find the start, end and halfway point first.",
  },

  // Number Nexus — operations
  addition: {
    tip: "Start with the bigger number, then count on.",
    strengthLine: "You added those numbers really well!",
    focusLine: "Count on from the bigger number.",
  },
  subtraction: {
    tip: "Count back one step at a time to take away.",
    strengthLine: "Great work taking numbers away!",
    focusLine: "Count back slowly, one step at a time.",
  },
  multiplication: {
    tip: "Multiplying is counting equal groups the fast way.",
    strengthLine: "You know your times tables really well!",
    focusLine: "Picture equal groups added together.",
  },
  division: {
    tip: "Sharing fairly means every group gets the same.",
    strengthLine: "You shared into equal groups really well!",
    focusLine: "Give one to each group until none are left.",
  },

  // Number Nexus — rational & proportion
  fractions: {
    tip: "The bottom number shows how many equal parts.",
    strengthLine: "You understand fractions really well!",
    focusLine: "Check every part is exactly the same size.",
  },
  decimals: {
    tip: "The decimal point keeps wholes and parts apart.",
    strengthLine: "Great work reading those decimals!",
    focusLine: "Line up the decimal points before comparing.",
  },
  percentages: {
    tip: "Percent always means out of one hundred.",
    strengthLine: "You worked out the percentages really well!",
    focusLine: "Remember, percent means out of one hundred.",
  },

  // Chance Hollow — probability
  chance_words: {
    tip: "Match the chance word to how often the event could happen.",
    strengthLine: "You used chance words clearly today!",
    focusLine: "Check if the event is certain, impossible, likely, or unlikely.",
  },
  chance_outcomes: {
    tip: "List only the results that could really happen.",
    strengthLine: "You named possible outcomes clearly today!",
    focusLine: "Check the tool, then list every possible outcome.",
  },
  chance_prediction: {
    tip: "Use the possible outcomes before making a prediction.",
    strengthLine: "You connected predictions to outcomes well!",
    focusLine: "Make your prediction from the outcomes you can see.",
  },
  chance_variation: {
    tip: "Repeated trials can change because chance results vary.",
    strengthLine: "You described chance results clearly today!",
    focusLine: "Compare the tallies and describe what changed.",
  },
  chance_equal_unequal: {
    tip: "Count how many equally likely ways each outcome can occur.",
    strengthLine: "You compared equal and unequal chances accurately today!",
    focusLine: "Compare regions, faces, cards, or counters before deciding.",
  },
  chance_dice_pairs: {
    tip: "Use the six-by-six grid to count every ordered dice pair.",
    strengthLine: "You uncovered the hidden two-dice odds today!",
    focusLine: "Count the pairs inside each grouped result.",
  },
  chance_frequency: {
    tip: "Write the outcome count over the total number of trials.",
    strengthLine: "You used frequency evidence clearly today!",
    focusLine: "Compare relative frequency, not only the outcome count.",
  },
  chance_investigation: {
    tip: "Keep the method consistent and record every trial result.",
    strengthLine: "You defended your probability conclusion with evidence!",
    focusLine: "Connect your conclusion to the recorded frequencies.",
  },
  chance_scale: {
    tip: "Locate zero, one half and one before placing the probability.",
    strengthLine: "You connected probability forms accurately today!",
    focusLine: "Match the fraction, decimal and percentage to one point.",
  },
  chance_expected: {
    tip: "Multiply the trial count by the expected probability.",
    strengthLine: "You compared expected and observed results carefully!",
    focusLine: "Keep expected predictions separate from observed evidence.",
  },
  chance_long_run: {
    tip: "Larger samples tend to reduce relative variation, not guarantee perfection.",
    strengthLine: "You tracked long-run frequency with precise evidence!",
    focusLine: "Compare relative frequencies across increasing trial counts.",
  },
  chance_simulation: {
    tip: "A valid simulator preserves every outcome's probability each trial.",
    strengthLine: "You engineered and checked probability models accurately!",
    focusLine: "Check mapping, replacement and whether probabilities total one.",
  },

  // Statistica — statistics
  statistica_collect: {
    tip: "Use the question to decide what data to collect.",
    strengthLine: "You collected and sorted data clearly today!",
    focusLine: "Check the question before choosing the data.",
  },
  statistica_record: {
    tip: "Record each response once, then check the total.",
    strengthLine: "You recorded the data carefully today!",
    focusLine: "Check each tally, table entry, or category once.",
  },
  statistica_display: {
    tip: "Choose a display that makes the data easy to compare.",
    strengthLine: "You represented the data clearly today!",
    focusLine: "Match the display to the kind of data.",
  },
  statistica_interpret: {
    tip: "Use the data evidence before making a conclusion.",
    strengthLine: "You used data evidence well today!",
    focusLine: "Point to the graph or table before answering.",
  },
  statistica_investigate: {
    tip: "Ask, collect, represent, then interpret the data.",
    strengthLine: "You followed the investigation process well!",
    focusLine: "Work through the investigation steps in order.",
  },
  statistica_media: {
    tip: "Check whether the evidence really supports the claim.",
    strengthLine: "You critiqued the statistical evidence well!",
    focusLine: "Compare the claim with the data shown.",
  },

  // Starpath — space and spatial reasoning
  starpath_shape: {
    tip: "Use the shape features, not its colour or size.",
    strengthLine: "You reasoned about shapes clearly today!",
    focusLine: "Check the sides, faces, edges, or vertices.",
  },
  starpath_position: {
    tip: "Name the reference point before describing the position.",
    strengthLine: "You used position language clearly today!",
    focusLine: "Check where it is compared with the reference.",
  },
  starpath_map: {
    tip: "Use the map key and location clues together.",
    strengthLine: "You read the map evidence well today!",
    focusLine: "Find the landmark first, then follow the clue.",
  },
  starpath_transform: {
    tip: "Track what changes and what stays the same.",
    strengthLine: "You handled transformations clearly today!",
    focusLine: "Check the transformation rule before choosing.",
  },
  starpath_object: {
    tip: "Use object features to justify your choice.",
    strengthLine: "You reasoned about 3D objects clearly today!",
    focusLine: "Check faces, edges, vertices, and surfaces.",
  },

  // Number Nexus — money & time
  money: {
    tip: "Add coins by starting with the biggest one.",
    strengthLine: "You counted that money really well!",
    focusLine: "Start with the biggest coins, then add the rest.",
  },
  time: {
    tip: "Short hand shows hours, long hand shows minutes.",
    strengthLine: "You read the clock really well!",
    focusLine: "Check the short hand for the hour first.",
  },

  // Measurelands — capacity, area, perimeter
  capacity: {
    tip: "Use cup counts or fill clues, not container height.",
    strengthLine: "You compared how much each holds really well!",
    focusLine: "Compare the measured capacity clue first.",
  },
  area: {
    tip: "Area is the space inside — count the squares.",
    strengthLine: "You measured the area really well!",
    focusLine: "Count every square inside the shape.",
  },
  perimeter: {
    tip: "Perimeter is the distance all the way around.",
    strengthLine: "You measured around the shape really well!",
    focusLine: "Add up every side, all the way around.",
  },

  // Measurelands — Prep exact lesson and quiz tips
  ml_prep_w1_l1: { tip: "Line up the starts, then compare which end reaches farther." },
  ml_prep_w1_l2: { tip: "Find the shortest length first, then place the longer ones." },
  ml_prep_w1_l3: { tip: "Count each equal path piece once from start to finish." },
  ml_prep_w2_l1: { tip: "Use heavy or light from the object, not its card size." },
  ml_prep_w2_l2: { tip: "Place the lightest object first and the heaviest last." },
  ml_prep_w2_l3: { tip: "A level scale means both sides have equal mass." },
  ml_prep_w3_l1: { tip: "Choose holds more by the container's real capacity." },
  ml_prep_w3_l2: { tip: "Order containers by how much they can hold." },
  ml_prep_w3_l3: { tip: "Look for empty, half full, nearly full, or full." },
  ml_prep_w4_l1: { tip: "Choose the activity that usually takes more time." },
  ml_prep_w4_l2: { tip: "Order activities from quickest to longest in real life." },
  ml_prep_w4_l3: { tip: "Sort by how long the activity takes: a short time or a long time." },
  ml_prep_w5_l1: { tip: "Use the day name and week-trail cue together." },
  ml_prep_w5_l2: { tip: "Days follow the same order every week." },
  ml_prep_w5_l3: { tip: "Weekdays are school days; weekends are Saturday and Sunday." },
  ml_prep_w6_l1: { tip: "Match the scene to morning, lunchtime, afternoon, evening, or night." },
  ml_prep_w6_l2: { tip: "Choose when the activity usually happens in the day." },
  ml_prep_w6_l3: { tip: "Put daily events in the order they happen." },
  ml_prep_w7_l1: { tip: "Today is the calendar card with the special star." },
  ml_prep_w7_l2: { tip: "Yesterday is before today; tomorrow is after today." },
  ml_prep_w7_l3: { tip: "Move one day forward to find what comes next." },
  ml_prep_w8_l1: { tip: "Identify length, mass, or capacity before choosing." },
  ml_prep_w8_l2: { tip: "Use quick, slow, first, and next clues." },
  ml_prep_w8_l3: { tip: "Choose the measurement strategy that matches the challenge." },
  ml_prep_w1_quiz: { tip: "Use longer, shorter, and path-count strategies from Length Lands." },
  ml_prep_w2_quiz: { tip: "Use heavy, light, order, and balance clues." },
  ml_prep_w3_quiz: { tip: "Use holds-more, ordering, and fill-state clues." },
  ml_prep_w4_quiz: { tip: "Use quicker, slower, and activity-order clues." },
  ml_prep_w5_quiz: { tip: "Use day names, day order, and weekday clues." },
  ml_prep_w6_quiz: { tip: "Use time-of-day scenes and routine order." },
  ml_prep_w7_quiz: { tip: "Use today as the anchor, then move one day." },
  ml_prep_w8_quiz: { tip: "Identify the measurement type before choosing your strategy." },

  // Measurelands — Year 1 exact lesson and quiz tips
  ml_y1_w1_l1: { tip: "Count equal blocks touching end-to-end to measure length." },
  ml_y1_w1_l2: { tip: "Compare block numbers; more blocks means longer." },
  ml_y1_w1_l3: { tip: "A fair length measure has no gaps or overlaps." },
  ml_y1_w2_l1: { tip: "Count the equal balance cubes to measure mass." },
  ml_y1_w2_l2: { tip: "Compare mass by cube counts, not object size." },
  ml_y1_w2_l3: { tip: "Measurements are fair only when the unit stays the same." },
  ml_y1_w3_l1: { tip: "Count the cups using the same cup each time." },
  ml_y1_w3_l2: { tip: "Compare capacity by cup counts, not container height." },
  ml_y1_w3_l3: { tip: "Choose a capacity unit that makes measuring sensible." },
  ml_y1_w4_l1: { tip: "Choose hour, day, or week by the activity length." },
  ml_y1_w4_l2: { tip: "Compare durations by usual time, not picture size." },
  ml_y1_w4_l3: { tip: "Sort activities by about an hour, day, or week." },
  ml_y1_w5_l1: { tip: "Seven days make one week; use the full strip." },
  ml_y1_w5_l2: { tip: "A month is bigger because it has several weeks." },
  ml_y1_w5_l3: { tip: "Months repeat in the same order after December." },
  ml_y1_w6_l1: { tip: "Find the date by matching row and day position." },
  ml_y1_w6_l2: { tip: "Start at the date, then count forward or back." },
  ml_y1_w6_l3: { tip: "Check the calendar day and date together." },
  ml_y1_w7_l1: { tip: "Yesterday is one day before today on the calendar." },
  ml_y1_w7_l2: { tip: "Today is your anchor day on the calendar." },
  ml_y1_w7_l3: { tip: "Tomorrow is one day after today on the calendar." },
  ml_y1_w8_l1: { tip: "Use first, next, and last to order the routine." },
  ml_y1_w8_l2: { tip: "Match each activity to when it happens in the day." },
  ml_y1_w8_l3: { tip: "Sequence the story by what must happen next." },
  ml_y1_w1_quiz: { tip: "Use block counts, fair alignment, and no-gap measuring." },
  ml_y1_w2_quiz: { tip: "Use balance-cube counts and same-unit reasoning." },
  ml_y1_w3_quiz: { tip: "Use cup counts and sensible units, not appearance." },
  ml_y1_w4_quiz: { tip: "Use hour, day, and week duration clues." },
  ml_y1_w5_quiz: { tip: "Use day, week, month, and year order." },
  ml_y1_w6_quiz: { tip: "Find the date first, then count on the calendar." },
  ml_y1_w7_quiz: { tip: "Use today as the anchor for yesterday and tomorrow." },
  ml_y1_w8_quiz: { tip: "Use first, next, last, and story order." },

  // Measurelands — Year 2 exact lesson and quiz tips
  ml_y2_w1_l1: { tip: "Measure both lengths, then compare how many more units." },
  ml_y2_w1_l2: { tip: "Order by unit count; the greatest count goes last." },
  ml_y2_w1_l3: { tip: "Choose the tool that fits the object's size." },
  ml_y2_w2_l1: { tip: "The balance cubes tell the answer, not object size." },
  ml_y2_w2_l2: { tip: "Compare cube counts to find by how many." },
  ml_y2_w2_l3: { tip: "Predict first, then prove it with cube counts." },
  ml_y2_w3_l1: { tip: "Compare cup counts first, not container height." },
  ml_y2_w3_l2: { tip: "Order capacities by cup count from least to greatest." },
  ml_y2_w3_l3: { tip: "Choose the unit that makes measuring quickest and clearest." },
  ml_y2_w4_l1: { tip: "Check whether the measure stops on or between units." },
  ml_y2_w4_l2: { tip: "The closer measure has less leftover space." },
  ml_y2_w1_quiz: { tip: "Use measured counts to compare, order, and choose tools." },
  ml_y2_w2_quiz: { tip: "Use balance-cube counts to prove mass comparisons." },
  ml_y2_w3_quiz: { tip: "Use cup counts and sensible capacity units to justify answers." },
  ml_y2_w4_quiz: { tip: "Use exact and in-between measures to choose closer counts." },

  // Measurelands — Year 3 exact lesson tips
  ml_y3_w3_l1: { tip: "Think about how heavy the object would feel, then choose grams or kilograms." },
  ml_y3_w3_l2: { tip: "Read the number and unit on the scale before choosing the mass." },
  ml_y3_w3_l3: { tip: "Compare the mass measurements first; the greater measurement is heavier." },

  // Measurelands — Year 4 exact lesson tips
  ml_y4_w1_l1: { tip: "If the object finishes between two whole numbers, read the smaller marks carefully before choosing your answer." },
  ml_y4_w1_l2: { tip: "Measure twice, answer once. Accurate measurers always check where the object starts and finishes." },
  ml_y4_w1_l3: { tip: "Always use the measurement — not just your eyes — to solve the problem." },
  ml_y4_w2_l1: { tip: "Read the measurement carefully before choosing your answer." },
  ml_y4_w2_l2: { tip: "Read the liquid level where it meets the markings." },
  ml_y4_w2_l3: { tip: "Good scientists use measurements to solve problems—not guesses." },
  ml_y4_w3_l1: { tip: "Higher temperatures mean warmer weather." },
  ml_y4_w3_l2: { tip: "Read every marking before choosing your answer." },
  ml_y4_w3_l3: { tip: "Compare the numbers carefully to solve the problem." },
  ml_y4_w4_l1: { tip: "Measure every side before you calculate." },
  ml_y4_w4_l2: { tip: "Add every outside side exactly once." },
  ml_y4_w4_l3: { tip: "Perimeter tells us how far it is all the way around." },
  ml_y4_w5_l1: { tip: "Cover every part of the shape using equal square tiles." },
  ml_y4_w5_l2: { tip: "Compare the number of square units, not just the shape." },
  ml_y4_w5_l3: { tip: "Area helps us work out how much space we have." },
  ml_y4_w6_l1: { tip: "Small time units join together to make bigger ones." },
  ml_y4_w6_l2: { tip: "Elapsed time is the time between the start and the finish." },
  ml_y4_w6_l3: { tip: "Draw or imagine a timeline before solving a time problem." },
  ml_y4_w7_l1: { tip: "An angle measures how much something turns." },
  ml_y4_w7_l2: { tip: "Compare every angle to a right angle first." },
  ml_y4_w7_l3: { tip: "Look for angles in everyday objects—you'll find them everywhere." },
  ml_y4_w8_l1: { tip: "Choose the best measuring tool before you start." },
  ml_y4_w8_l2: { tip: "Scientists compare measurements to make decisions." },
  ml_y4_w8_l3: { tip: "Real-world problems often need more than one measurement skill." },
  ml_y5_w1_l1: { tip: "Choose the unit that best matches the size of the object." },
  ml_y5_w1_l2: { tip: "Smaller units help when you need greater accuracy." },
  ml_y5_w1_l3: { tip: "Great measurers explain why they chose a particular unit." },
  ml_y5_w2_l1: { tip: "When a whole unit isn't accurate enough, use a smaller unit as well." },
  ml_y5_w2_l2: { tip: "Read both parts of the measurement before comparing." },
  ml_y5_w2_l3: { tip: "Accurate measurements help us make better decisions." },
  ml_y5_w3_l1: { tip: "If opposite sides are equal, measure once and use the value twice." },
  ml_y5_w3_l2: { tip: "Follow the entire outside boundary before you begin adding." },
  ml_y5_w3_l3: { tip: "Perimeter helps us work out the length of fences, paths and boundaries." },
  ml_y5_w4_l1: { tip: "Look for rows and columns before you start counting." },
  ml_y5_w4_l2: { tip: "Every row has the same number of squares." },
  ml_y5_w4_l3: { tip: "Architects use area to work out how much space needs to be covered." },
  ml_y5_w5_l1: { tip: "Ask yourself: am I measuring around it, or covering it?" },
  ml_y5_w5_l2: { tip: "Shapes can have the same area but different perimeters." },
  ml_y5_w5_l3: { tip: "Good mathematicians choose the correct measurement before they calculate." },
  ml_y5_w6_l1: { tip: "24-hour time removes the need for am and pm." },
  ml_y5_w6_l2: { tip: "Read every row carefully before choosing your answer." },
  ml_y5_w6_l3: { tip: "The best plan isn't always the earliest — check every option." },
  ml_y5_w7_l1: { tip: "Centre on the vertex, baseline on 0°, then read the scale that starts at zero." },
  ml_y5_w7_l2: { tip: "Start at zero, then drag to the exact degree you need." },
  ml_y5_w7_l3: { tip: "Picture the target angle against 90°, aim the beam, then press Estimate to check with the protractor." },
  ml_y5_w8_l1: { tip: "Choose the measurement before choosing the calculation." },
  ml_y5_w8_l2: { tip: "Professionals rely on accurate measurements, not guesses." },
  ml_y5_w8_l3: { tip: "The best problem solvers plan first, then calculate." },
  ml_y6_w1_l1: { tip: "Look for the pattern before looking for the formula." },
  ml_y6_w1_l2: { tip: "Length tells you how many columns; width tells you how many rows." },
  ml_y6_w1_l3: { tip: "The area formula saves time — it counts every square without counting one by one." },
  ml_y6_w2_l1: { tip: "When a shape looks difficult, look for rectangles hiding inside it." },
  ml_y6_w2_l2: { tip: "Find each rectangle's area first, then combine the totals." },
  ml_y6_w2_l3: { tip: "Breaking a big problem into smaller ones is a powerful strategy." },
  ml_y6_w3_l1: { tip: "Volume is built one cube at a time." },
  ml_y6_w3_l2: { tip: "Look for layers before counting every cube." },
  ml_y6_w3_l3: { tip: "Volume tells us how much space something can hold." },
  ml_y6_w4_l1: { tip: "The tape is in cm; 1 m is 100 cm — a smaller unit means a bigger number." },
  ml_y6_w4_l2: { tip: "g to kg and mL to L are both jumps of 1000." },
  ml_y6_w4_l3: { tip: "To compare, convert both amounts to the same unit first." },
  ml_y6_w5_l1: { tip: "Compare every travel option before choosing — the earliest isn't always the best." },
  ml_y6_w5_l2: { tip: "Break long problems into smaller time calculations, one leg at a time." },
  ml_y6_w5_l3: { tip: "The best plan is the one that meets every requirement, not just the fastest." },
  ml_y6_w6_l1: { tip: "Angles on a straight line always add to 180°." },
  ml_y6_w6_l2: { tip: "Angles around one point always add to 360°." },
  ml_y6_w6_l3: { tip: "Look for relationships before reaching for the protractor." },
  ml_y6_w7_l1: { tip: "Before you calculate, decide what you're actually measuring." },
  ml_y6_w7_l2: { tip: "Sometimes the smartest solution is also the simplest." },
  ml_y6_w7_l3: { tip: "Master mathematicians justify their thinking — not just their answers." },
  ml_y6_w8_l1: { tip: "Every great design begins with the right measurements." },
  ml_y6_w8_l2: { tip: "Good engineers compare several solutions before choosing the best one." },
  ml_y6_w8_l3: { tip: "The best mathematicians can explain why their solution works." },
  ...STARPATH_LESSON_COACHING,
  ...NUMBER_LEVEL5_COACHING,
};

const FALLBACK: SkillCoaching = {
  tip: "Keep practising — you get a little better every time!",
};

// Explicit lesson → coaching key (the lessons we control).
const LESSON_KEY_MAP: Record<string, string> = {
  "y3-chance-w1-l1": "chance_words",
  "y3-chance-w1-l2": "chance_words",
  "y3-chance-w1-l3": "chance_words",
  "y3-chance-w2-l1": "chance_words",
  "y3-chance-w2-l2": "chance_words",
  "y3-chance-w2-l3": "chance_words",
  "y3-chance-w3-l1": "chance_outcomes",
  "y3-chance-w3-l2": "chance_outcomes",
  "y3-chance-w3-l3": "chance_outcomes",
  "y3-chance-w4-l1": "chance_prediction",
  "y3-chance-w4-l2": "chance_prediction",
  "y3-chance-w4-l3": "chance_prediction",
  "y3-chance-w5-l1": "chance_variation",
  "y3-chance-w5-l2": "chance_variation",
  "y3-chance-w5-l3": "chance_variation",
  "y3-chance-w6-l1": "chance_variation",
  "y3-chance-w6-l2": "chance_variation",
  "y3-chance-w6-l3": "chance_variation",
  "y4-chance-w1-l1": "chance_outcomes",
  "y4-chance-w1-l2": "chance_outcomes",
  "y4-chance-w1-l3": "chance_outcomes",
  "y4-chance-w2-l1": "chance_outcomes",
  "y4-chance-w2-l2": "chance_outcomes",
  "y4-chance-w2-l3": "chance_outcomes",
  "y4-chance-w3-l1": "chance_prediction",
  "y4-chance-w3-l2": "chance_prediction",
  "y4-chance-w3-l3": "chance_prediction",
  "y4-chance-w4-l1": "chance_prediction",
  "y4-chance-w4-l2": "chance_prediction",
  "y4-chance-w4-l3": "chance_prediction",
  "y4-chance-w5-l1": "chance_prediction",
  "y4-chance-w5-l2": "chance_prediction",
  "y4-chance-w5-l3": "chance_prediction",
  "y4-chance-w6-l1": "chance_variation",
  "y4-chance-w6-l2": "chance_variation",
  "y4-chance-w6-l3": "chance_variation",
  "y5-chance-w1-l1": "chance_outcomes",
  "y5-chance-w1-l2": "chance_outcomes",
  "y5-chance-w1-l3": "chance_equal_unequal",
  "y5-chance-w2-l1": "chance_equal_unequal",
  "y5-chance-w2-l2": "chance_equal_unequal",
  "y5-chance-w2-l3": "chance_equal_unequal",
  "y5-chance-w3-l1": "chance_dice_pairs",
  "y5-chance-w3-l2": "chance_dice_pairs",
  "y5-chance-w3-l3": "chance_dice_pairs",
  "y5-chance-w4-l1": "chance_frequency",
  "y5-chance-w4-l2": "chance_frequency",
  "y5-chance-w4-l3": "chance_frequency",
  "y5-chance-w5-l1": "chance_frequency",
  "y5-chance-w5-l2": "chance_frequency",
  "y5-chance-w5-l3": "chance_frequency",
  "y5-chance-w6-l1": "chance_investigation",
  "y5-chance-w6-l2": "chance_investigation",
  "y5-chance-w6-l3": "chance_investigation",
  "y6-chance-w1-l1": "chance_scale",
  "y6-chance-w1-l2": "chance_scale",
  "y6-chance-w1-l3": "chance_scale",
  "y6-chance-w2-l1": "chance_scale",
  "y6-chance-w2-l2": "chance_scale",
  "y6-chance-w2-l3": "chance_scale",
  "y6-chance-w3-l1": "chance_expected",
  "y6-chance-w3-l2": "chance_expected",
  "y6-chance-w3-l3": "chance_expected",
  "y6-chance-w4-l1": "chance_long_run",
  "y6-chance-w4-l2": "chance_long_run",
  "y6-chance-w4-l3": "chance_long_run",
  "y6-chance-w5-l1": "chance_simulation",
  "y6-chance-w5-l2": "chance_simulation",
  "y6-chance-w5-l3": "chance_simulation",
  "y6-chance-w6-l1": "chance_investigation",
  "y6-chance-w6-l2": "chance_investigation",
  "y6-chance-w6-l3": "chance_investigation",
  "y0-measurement-w1-l1": "ml_prep_w1_l1",
  "y0-measurement-w1-l2": "ml_prep_w1_l2",
  "y0-measurement-w1-l3": "ml_prep_w1_l3",
  "y0-measurement-w2-l1": "ml_prep_w2_l1",
  "y0-measurement-w2-l2": "ml_prep_w2_l2",
  "y0-measurement-w2-l3": "ml_prep_w2_l3",
  "y0-measurement-w3-l1": "ml_prep_w3_l1",
  "y0-measurement-w3-l2": "ml_prep_w3_l2",
  "y0-measurement-w3-l3": "ml_prep_w3_l3",
  "y0-measurement-w4-l1": "ml_prep_w4_l1",
  "y0-measurement-w4-l2": "ml_prep_w4_l2",
  "y0-measurement-w4-l3": "ml_prep_w4_l3",
  "y0-measurement-w5-l1": "ml_prep_w5_l1",
  "y0-measurement-w5-l2": "ml_prep_w5_l2",
  "y0-measurement-w5-l3": "ml_prep_w5_l3",
  "y0-measurement-w6-l1": "ml_prep_w6_l1",
  "y0-measurement-w6-l2": "ml_prep_w6_l2",
  "y0-measurement-w6-l3": "ml_prep_w6_l3",
  "y0-measurement-w7-l1": "ml_prep_w7_l1",
  "y0-measurement-w7-l2": "ml_prep_w7_l2",
  "y0-measurement-w7-l3": "ml_prep_w7_l3",
  "y0-measurement-w8-l1": "ml_prep_w8_l1",
  "y0-measurement-w8-l2": "ml_prep_w8_l2",
  "y0-measurement-w8-l3": "ml_prep_w8_l3",
  "prep-measurement-w1-weekly-quiz": "ml_prep_w1_quiz",
  "prep-measurement-w2-weekly-quiz": "ml_prep_w2_quiz",
  "prep-measurement-w3-weekly-quiz": "ml_prep_w3_quiz",
  "prep-measurement-w4-weekly-quiz": "ml_prep_w4_quiz",
  "prep-measurement-w5-weekly-quiz": "ml_prep_w5_quiz",
  "prep-measurement-w6-weekly-quiz": "ml_prep_w6_quiz",
  "prep-measurement-w7-weekly-quiz": "ml_prep_w7_quiz",
  "prep-measurement-w8-weekly-quiz": "ml_prep_w8_quiz",
  "y1-measurement-w1-l1": "ml_y1_w1_l1",
  "y1-measurement-w1-l2": "ml_y1_w1_l2",
  "y1-measurement-w1-l3": "ml_y1_w1_l3",
  "y1-measurement-w2-l1": "ml_y1_w2_l1",
  "y1-measurement-w2-l2": "ml_y1_w2_l2",
  "y1-measurement-w2-l3": "ml_y1_w2_l3",
  "y1-measurement-w3-l1": "ml_y1_w3_l1",
  "y1-measurement-w3-l2": "ml_y1_w3_l2",
  "y1-measurement-w3-l3": "ml_y1_w3_l3",
  "y1-measurement-w4-l1": "ml_y1_w4_l1",
  "y1-measurement-w4-l2": "ml_y1_w4_l2",
  "y1-measurement-w4-l3": "ml_y1_w4_l3",
  "y1-measurement-w5-l1": "ml_y1_w5_l1",
  "y1-measurement-w5-l2": "ml_y1_w5_l2",
  "y1-measurement-w5-l3": "ml_y1_w5_l3",
  "y1-measurement-w6-l1": "ml_y1_w6_l1",
  "y1-measurement-w6-l2": "ml_y1_w6_l2",
  "y1-measurement-w6-l3": "ml_y1_w6_l3",
  "y1-measurement-w7-l1": "ml_y1_w7_l1",
  "y1-measurement-w7-l2": "ml_y1_w7_l2",
  "y1-measurement-w7-l3": "ml_y1_w7_l3",
  "y1-measurement-w8-l1": "ml_y1_w8_l1",
  "y1-measurement-w8-l2": "ml_y1_w8_l2",
  "y1-measurement-w8-l3": "ml_y1_w8_l3",
  "year1-measurement-w1-weekly-quiz": "ml_y1_w1_quiz",
  "year1-measurement-w2-weekly-quiz": "ml_y1_w2_quiz",
  "year1-measurement-w3-weekly-quiz": "ml_y1_w3_quiz",
  "year1-measurement-w4-weekly-quiz": "ml_y1_w4_quiz",
  "year1-measurement-w5-weekly-quiz": "ml_y1_w5_quiz",
  "year1-measurement-w6-weekly-quiz": "ml_y1_w6_quiz",
  "year1-measurement-w7-weekly-quiz": "ml_y1_w7_quiz",
  "year1-measurement-w8-weekly-quiz": "ml_y1_w8_quiz",
  "y2-measurement-w1-l1": "ml_y2_w1_l1",
  "y2-measurement-w1-l2": "ml_y2_w1_l2",
  "y2-measurement-w1-l3": "ml_y2_w1_l3",
  "y2-measurement-w2-l1": "ml_y2_w2_l1",
  "y2-measurement-w2-l2": "ml_y2_w2_l2",
  "y2-measurement-w2-l3": "ml_y2_w2_l3",
  "y2-measurement-w3-l1": "ml_y2_w3_l1",
  "y2-measurement-w3-l2": "ml_y2_w3_l2",
  "y2-measurement-w3-l3": "ml_y2_w3_l3",
  "y2-measurement-w4-l1": "ml_y2_w4_l1",
  "y2-measurement-w4-l2": "ml_y2_w4_l2",
  "year2-measurement-w1-weekly-quiz": "ml_y2_w1_quiz",
  "year2-measurement-w2-weekly-quiz": "ml_y2_w2_quiz",
  "year2-measurement-w3-weekly-quiz": "ml_y2_w3_quiz",
  "year2-measurement-w4-weekly-quiz": "ml_y2_w4_quiz",
  "y3-measurement-w3-l1": "ml_y3_w3_l1",
  "y3-measurement-w3-l2": "ml_y3_w3_l2",
  "y3-measurement-w3-l3": "ml_y3_w3_l3",
  "y4-measurement-w1-l1": "ml_y4_w1_l1",
  "y4-measurement-w1-l2": "ml_y4_w1_l2",
  "y4-measurement-w1-l3": "ml_y4_w1_l3",
  "y4-measurement-w2-l1": "ml_y4_w2_l1",
  "y4-measurement-w2-l2": "ml_y4_w2_l2",
  "y4-measurement-w2-l3": "ml_y4_w2_l3",
  "y4-measurement-w3-l1": "ml_y4_w3_l1",
  "y4-measurement-w3-l2": "ml_y4_w3_l2",
  "y4-measurement-w3-l3": "ml_y4_w3_l3",
  "y4-measurement-w4-l1": "ml_y4_w4_l1",
  "y4-measurement-w4-l2": "ml_y4_w4_l2",
  "y4-measurement-w4-l3": "ml_y4_w4_l3",
  "y4-measurement-w5-l1": "ml_y4_w5_l1",
  "y4-measurement-w5-l2": "ml_y4_w5_l2",
  "y4-measurement-w5-l3": "ml_y4_w5_l3",
  "y4-measurement-w6-l1": "ml_y4_w6_l1",
  "y4-measurement-w6-l2": "ml_y4_w6_l2",
  "y4-measurement-w6-l3": "ml_y4_w6_l3",
  "y4-measurement-w7-l1": "ml_y4_w7_l1",
  "y4-measurement-w7-l2": "ml_y4_w7_l2",
  "y4-measurement-w7-l3": "ml_y4_w7_l3",
  "y4-measurement-w8-l1": "ml_y4_w8_l1",
  "y4-measurement-w8-l2": "ml_y4_w8_l2",
  "y4-measurement-w8-l3": "ml_y4_w8_l3",
  "y5-measurement-w1-l1": "ml_y5_w1_l1",
  "y5-measurement-w1-l2": "ml_y5_w1_l2",
  "y5-measurement-w1-l3": "ml_y5_w1_l3",
  "y5-measurement-w2-l1": "ml_y5_w2_l1",
  "y5-measurement-w2-l2": "ml_y5_w2_l2",
  "y5-measurement-w2-l3": "ml_y5_w2_l3",
  "y5-measurement-w3-l1": "ml_y5_w3_l1",
  "y5-measurement-w3-l2": "ml_y5_w3_l2",
  "y5-measurement-w3-l3": "ml_y5_w3_l3",
  "y5-measurement-w4-l1": "ml_y5_w4_l1",
  "y5-measurement-w4-l2": "ml_y5_w4_l2",
  "y5-measurement-w4-l3": "ml_y5_w4_l3",
  "y5-measurement-w5-l1": "ml_y5_w5_l1",
  "y5-measurement-w5-l2": "ml_y5_w5_l2",
  "y5-measurement-w5-l3": "ml_y5_w5_l3",
  "y5-measurement-w6-l1": "ml_y5_w6_l1",
  "y5-measurement-w6-l2": "ml_y5_w6_l2",
  "y5-measurement-w6-l3": "ml_y5_w6_l3",
  "y5-measurement-w7-l1": "ml_y5_w7_l1",
  "y5-measurement-w7-l2": "ml_y5_w7_l2",
  "y5-measurement-w7-l3": "ml_y5_w7_l3",
  "y5-measurement-w8-l1": "ml_y5_w8_l1",
  "y5-measurement-w8-l2": "ml_y5_w8_l2",
  "y5-measurement-w8-l3": "ml_y5_w8_l3",
  "y6-measurement-w1-l1": "ml_y6_w1_l1",
  "y6-measurement-w1-l2": "ml_y6_w1_l2",
  "y6-measurement-w1-l3": "ml_y6_w1_l3",
  "y6-measurement-w2-l1": "ml_y6_w2_l1",
  "y6-measurement-w2-l2": "ml_y6_w2_l2",
  "y6-measurement-w2-l3": "ml_y6_w2_l3",
  "y6-measurement-w3-l1": "ml_y6_w3_l1",
  "y6-measurement-w3-l2": "ml_y6_w3_l2",
  "y6-measurement-w3-l3": "ml_y6_w3_l3",
  "y6-measurement-w4-l1": "ml_y6_w4_l1",
  "y6-measurement-w4-l2": "ml_y6_w4_l2",
  "y6-measurement-w4-l3": "ml_y6_w4_l3",
  "y6-measurement-w5-l1": "ml_y6_w5_l1",
  "y6-measurement-w5-l2": "ml_y6_w5_l2",
  "y6-measurement-w5-l3": "ml_y6_w5_l3",
  "y6-measurement-w6-l1": "ml_y6_w6_l1",
  "y6-measurement-w6-l2": "ml_y6_w6_l2",
  "y6-measurement-w6-l3": "ml_y6_w6_l3",
  "y6-measurement-w7-l1": "ml_y6_w7_l1",
  "y6-measurement-w7-l2": "ml_y6_w7_l2",
  "y6-measurement-w7-l3": "ml_y6_w7_l3",
  "y6-measurement-w8-l1": "ml_y6_w8_l1",
  "y6-measurement-w8-l2": "ml_y6_w8_l2",
  "y6-measurement-w8-l3": "ml_y6_w8_l3",
  ...STARPATH_LESSON_COACHING_KEYS,
  ...NUMBER_LEVEL5_COACHING_KEYS,
};

function normalizeLessonId(lessonId: string): string {
  return lessonId.toLowerCase().replace(/\s+/g, "");
}

/** Resolve a coaching key from the lesson + its observed topics/skills. */
export function resolveCoachingKey(input: {
  realmId?: string | null;
  lessonId?: string | null;
  topicLabels?: string[];
  practisedSkills?: string[];
}): string {
  const explicit = input.lessonId
    ? LESSON_KEY_MAP[input.lessonId] ?? LESSON_KEY_MAP[normalizeLessonId(input.lessonId)]
    : undefined;
  if (explicit) return explicit;

  const hay = [...(input.practisedSkills ?? []), ...(input.topicLabels ?? [])]
    .join(" ")
    .toLowerCase();

  // ── Realm-specific fallbacks ──
  if (input.realmId === "pattern" || /^y\d+-(?:algebra|pattern)-/.test(input.lessonId ?? "")) {
    if (/graph|coordinate|axis|axes|ordered pair/.test(hay)) return "algebra_graph";
    if (/equation|balance|unknown|inverse|solve/.test(hay)) return "algebra_equation";
    if (/expression|substitut|expand|factoris|like term/.test(hay)) return "algebra_expression";
    return "pattern_rule";
  }
  if ((input.realmId === "number" || /^y\d+-w/.test(input.lessonId ?? "")) && /unit fraction/.test(hay)) return "fractions";
  if (input.realmId === "chance") {
    if (/variation|trial|tally|experiment|result/.test(hay)) return "chance_variation";
    if (/predict|prediction/.test(hay)) return "chance_prediction";
    if (/outcome|possible/.test(hay)) return "chance_outcomes";
    if (/chance|certain|impossible|likely|unlikely/.test(hay)) return "chance_words";
    return "chance_words";
  }

  if (input.realmId === "statistics") {
    if (/media|claim|misleading|critique|evidence/.test(hay)) return "statistica_media";
    if (/investigat|ask|question|collect|survey/.test(hay)) return "statistica_investigate";
    if (/infer|interpret|conclusion|compare|most|least|variation|range|mode|shape/.test(hay)) return "statistica_interpret";
    if (/graph|display|represent|picture|column|line/.test(hay)) return "statistica_display";
    if (/record|tally|table|frequency|list/.test(hay)) return "statistica_record";
    if (/data|categor|numerical|nominal|ordinal|discrete|continuous/.test(hay)) return "statistica_collect";
    return "statistica_interpret";
  }

  if (input.realmId === "space") {
    if (/transform|translation|reflection|rotation|tessell/.test(hay)) return "starpath_transform";
    if (/map|grid|coordinate|route|path|landmark|navigation/.test(hay)) return "starpath_map";
    if (/position|location|above|below|beside|behind|reference|direction/.test(hay)) return "starpath_position";
    if (/3d|object|solid|prism|net|cross-section|face|edge|vertex|vertices|surface/.test(hay)) return "starpath_object";
    if (/shape|side|symmetry|parallel|composite/.test(hay)) return "starpath_shape";
    return "starpath_shape";
  }

  // ── Measurement (Measurelands) ──
  if (/balanc/.test(hay)) return "balance";
  if (/order/.test(hay) && /(mass|weight|heav|light)/.test(hay)) return "mass_order";
  if (/(heav|light|mass|weigh)/.test(hay)) return "mass_compare";
  if (/perimeter/.test(hay)) return "perimeter";
  if (/\barea\b|square unit/.test(hay)) return "area";
  if (/capacity|volume|litre|liter|pour|how much.*hold|fill/.test(hay)) return "capacity";
  if (/order/.test(hay) && /(length|short|long|tall)/.test(hay)) return "length_order";
  if (/path/.test(hay)) return "path_measure";
  if (/(length|short|long|tall|measur|unit)/.test(hay)) return "length_compare";
  if (input.realmId === "measurement") {
    // A Measurelands miss never gets a number tip ("Multiplying is…" for "times").
    if (/duration|how long|second|minute|hour|time/.test(hay)) return "duration_compare";
    return "__fallback__";
  }

  // ── Number domains (most specific first) ──
  if (/percent|%/.test(hay)) return "percentages";
  if (/decimal/.test(hay)) return "decimals";
  if (/number line|halfway|marker/.test(hay)) return "number_line";
  if (/fraction|numerator|denominator|quarter|\bhalf\b|third|fifth|eighth/.test(hay)) return "fractions";
  if (/money|coin|cent|dollar|\$|price|cost|change/.test(hay)) return "money";
  if (/time|clock|o'?clock|hour|minute/.test(hay)) return "time";

  // ── Operations ──
  if (/multipl|times table|times|product|array|groups of/.test(hay)) return "multiplication";
  if (/divi|share|sharing|quotient/.test(hay)) return "division";
  if (/subtract|minus|take away|take-away|difference/.test(hay)) return "subtraction";
  if (/add|plus|\bsum\b|altogether|total/.test(hay)) return "addition";

  // ── Core number ──
  if (/place value|tens|hundreds|column|digit/.test(hay)) return "place_value";
  if (/order/.test(hay)) return "ordering_numbers";
  if (/count/.test(hay)) return "counting";
  if (/number|numeral/.test(hay)) return "number_id";
  return "__fallback__";
}

export function getSkillCoaching(key: string): SkillCoaching {
  return TABLE[key] ?? FALLBACK;
}
