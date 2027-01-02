import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { omit } from "@/lib/omit";
import {
  RELATION_PHRASE,
  sceneDistractors,
  theObject,
  type PositionObjectId,
  type PositionRelation,
} from "./position-objects";
import { seededOrder } from "@/data/activities/starpath/ground/answer-order";

// General object pool (cave is reserved as the "inside" container).
const OBJECTS: PositionObjectId[] = [
  "star",
  "planet",
  "moon",
  "rocket",
  "crystal",
  "satellite",
  "alien",
  "flag",
];

type PositionTaskOptions = {
  anchors?: PositionObjectId[];
  subjects?: PositionObjectId[];
};

function pickDistinct(round: number, count: number, avoid: PositionObjectId[]): PositionObjectId[] {
  const chosen: PositionObjectId[] = [];
  let step = 0;
  while (chosen.length < count && step < OBJECTS.length * 2) {
    const candidate = OBJECTS[(round + step) % OBJECTS.length]!;
    if (!avoid.includes(candidate) && !chosen.includes(candidate)) chosen.push(candidate);
    step += 1;
  }
  return chosen;
}

function oppositeSide(side: "left" | "right"): "left" | "right" {
  return side === "left" ? "right" : "left";
}

// The position where a same-object decoy is placed, so the clue can only be
// solved by reading position (not just "find the star").
function decoyOf(relation: PositionRelation): { relation: PositionRelation; side?: "left" | "right" } {
  switch (relation) {
    case "above":
      return { relation: "below" };
    case "below":
      return { relation: "above" };
    case "beside":
      // Both side spots count as "beside", so the same-object decoy goes above instead.
      return { relation: "above" };
    case "behind":
      return { relation: "in-front" };
    case "in-front":
      return { relation: "behind" };
    case "inside":
      // Fillers occupy both beside spots, so the same-object decoy goes above
      // the cave (never on top of a filler).
      return { relation: "above" };
    default:
      return { relation: "below" };
  }
}

/** The first subject in the pool, from this round's place onwards, that is not the anchor. */
function subjectFor(pool: PositionObjectId[], round: number, anchor: PositionObjectId): PositionObjectId | undefined {
  return pool.find((candidate, index) => candidate !== anchor && index >= round % pool.length) ?? pool.find((candidate) => candidate !== anchor);
}

// ── Find It ──────────────────────────────────────────────────────────────────
// The clue object appears twice, in the right spot and a wrong one, so only the position word finds it.
export function findItTask(round: number, target: number, relations: PositionRelation[], objectOptions?: PositionTaskOptions): PracticeTask {
  const relation = relations[round % relations.length]!;
  const side: "left" | "right" | undefined = relation === "beside" ? (round % 2 === 0 ? "left" : "right") : undefined;
  const anchors = objectOptions?.anchors;
  const anchor: PositionObjectId = relation === "inside" ? "cave" : anchors ? anchors[round % anchors.length]! : pickDistinct(round + 1, 1, [])[0]!;
  const clueObject = (objectOptions?.subjects && subjectFor(objectOptions.subjects, round, anchor)) ?? pickDistinct(round + 3, 1, [anchor])[0]!;
  const fillers = pickDistinct(round + 5, 2, [anchor, clueObject]);
  const decoy = decoyOf(relation);

  // Two "side" spots stay open for filler distractors; if the clue itself uses a
  // beside spot, the decoy takes "above" and fillers take "below" and the other side.
  const fillerSpots: Array<{ relation: PositionRelation; side?: "left" | "right" }> =
    relation === "beside"
      ? [{ relation: "below" }, { relation: "beside", side: oppositeSide(side ?? "right") }]
      : [
          { relation: "beside", side: "left" },
          { relation: "beside", side: "right" },
        ];

  const placements = [
    { id: `find-${target}-correct`, object: clueObject, relation, side },
    { id: `find-${target}-decoy`, object: clueObject, relation: decoy.relation, side: decoy.side },
    { id: `find-${target}-fa`, object: fillers[0]!, relation: fillerSpots[0]!.relation, side: fillerSpots[0]!.side },
    { id: `find-${target}-fb`, object: fillers[1]!, relation: fillerSpots[1]!.relation, side: fillerSpots[1]!.side },
  ];

  const clueText = `${theObject(clueObject)} ${RELATION_PHRASE[relation]} ${theObject(anchor)}`;
  return {
    kind: "starpathPositionFind",
    prompt: `Tap ${clueText}.`,
    speakText: `Tap ${clueText}. Look carefully at where each object is.`,
    target,
    anchorObject: anchor,
    placements,
    correctId: `find-${target}-correct`,
    feedback: {
      correct: `Yes! That is ${clueText}.`,
      wrong: `Find ${theObject(anchor)} first, then look ${RELATION_PHRASE[relation]} it.`,
    },
  };
}

// ── Say Where ────────────────────────────────────────────────────────────────
export function sayWhereTask(
  round: number,
  target: number,
  correctRelations: PositionRelation[],
  optionPool: PositionRelation[],
  objectOptions?: PositionTaskOptions,
): PracticeTask {
  const relation = correctRelations[round % correctRelations.length]!;
  const side: "left" | "right" | undefined = relation === "beside" ? (round % 2 === 0 ? "left" : "right") : undefined;
  const anchorPool = objectOptions?.anchors ?? OBJECTS;
  const subjectPool = objectOptions?.subjects ?? OBJECTS;
  const anchor: PositionObjectId = relation === "inside" ? "cave" : anchorPool[round % anchorPool.length]!;
  const subject = subjectPool.find((candidate, index) => candidate !== anchor && index >= round % subjectPool.length)
    ?? subjectPool.find((candidate) => candidate !== anchor)
    ?? pickDistinct(round + 4, 1, [anchor])[0]!;

  const distractors = optionPool.filter((candidate) => candidate !== relation);
  const chosenDistractors = [distractors[round % distractors.length]!, distractors[(round + 1) % distractors.length]!]
    .filter((value, index, self) => self.indexOf(value) === index)
    .slice(0, 2);
  while (chosenDistractors.length < 2) {
    const extra = optionPool.find((candidate) => candidate !== relation && !chosenDistractors.includes(candidate));
    if (!extra) break;
    chosenDistractors.push(extra);
  }
  // (The old order formula ignored the round, so the right word was always first.)
  const options = seededOrder(
    [relation, ...chosenDistractors].map((rel, index) => ({ id: `where-${target}-${rel}-${index}`, relation: rel })),
    `say-where-${round}-${target}`,
  );
  const correct = options.find((option) => option.relation === relation)!;

  return {
    kind: "starpathPositionWord",
    prompt: `Where is ${theObject(subject)}? Look at ${theObject(anchor)}.`,
    speakText: `Where is ${theObject(subject)}? Look at where it is compared with ${theObject(anchor)}.`,
    target,
    anchorObject: anchor,
    subjectObject: subject,
    relation,
    side,
    options,
    correctOptionId: correct.id,
    feedback: {
      correct: `Yes! ${theObject(subject, { capital: true })} is ${RELATION_PHRASE[relation]} ${theObject(anchor)}.`,
      wrong: `Find ${theObject(anchor)} first. ${theObject(subject, { capital: true })} is ${RELATION_PHRASE[relation]} ${theObject(anchor)}.`,
    },
  };
}

// ── Place It (planar: above / below / beside) ────────────────────────────────
export function placeItTask(round: number, target: number, objectOptions?: PositionTaskOptions): PracticeTask {
  const relation = (["above", "below", "beside"] as const)[round % 3]!;
  const anchorPool = objectOptions?.anchors ?? OBJECTS;
  const moverPool = objectOptions?.subjects ?? OBJECTS;
  const anchor = anchorPool[round % anchorPool.length]!;
  const mover = moverPool.find((candidate, index) => candidate !== anchor && index >= round % moverPool.length)
    ?? moverPool.find((candidate) => candidate !== anchor)
    ?? pickDistinct(round + 4, 1, [anchor])[0]!;
  const phrase = `${theObject(mover)} ${RELATION_PHRASE[relation]} ${theObject(anchor)}`;
  return {
    kind: "starpathPositionPlace",
    prompt: `Move ${phrase}.`,
    speakText: `Move ${phrase}. Drag it to the right spot.`,
    target,
    anchorObject: anchor,
    moverObject: mover,
    relation,
    slots: ["above", "below", "beside"],
    feedback: {
      correct: `Perfect! ${theObject(mover, { capital: true })} is now ${RELATION_PHRASE[relation]} ${theObject(anchor)}.`,
      wrong: `Find ${theObject(anchor)} first, then put it ${RELATION_PHRASE[relation]} ${theObject(anchor)}.`,
    },
  };
}

// ── Which Picture ────────────────────────────────────────────────────────────
export function whichPictureTask(
  round: number,
  target: number,
  relations: PositionRelation[],
  objectOptions?: PositionTaskOptions,
): PracticeTask {
  const relation = relations[round % relations.length]!;
  const side: "left" | "right" | undefined = relation === "beside" ? "right" : undefined;
  const anchorPool = objectOptions?.anchors ?? OBJECTS;
  const subjectPool = objectOptions?.subjects ?? OBJECTS;
  const anchor: PositionObjectId = relation === "inside" ? "cave" : anchorPool[round % anchorPool.length]!;
  const subject = subjectPool.find((candidate, index) => candidate !== anchor && index >= round % subjectPool.length)
    ?? subjectPool.find((candidate) => candidate !== anchor)
    ?? pickDistinct(round + 3, 1, [anchor])[0]!;
  const distractRels = sceneDistractors(relation, relations, anchor);
  const wrongRels = [distractRels[round % distractRels.length]!, distractRels[(round + 1) % distractRels.length]!];
  const scenes = [
    { relation, side },
    { relation: wrongRels[0]!, side: wrongRels[0] === "beside" ? ("left" as const) : undefined },
    { relation: wrongRels[1]!, side: wrongRels[1] === "beside" ? ("right" as const) : undefined },
  ]
    .map((scene, index) => ({
      id: `pic-${target}-${index}`,
      anchorObject: anchor,
      subjectObject: subject,
      relation: scene.relation,
      side: scene.side,
      isCorrect: index === 0,
    }));
  const shuffled = seededOrder(scenes, `which-picture-${round}-${target}`);
  const correct = scenes.find((scene) => scene.isCorrect)!;
  const clueText = `${theObject(subject)} ${RELATION_PHRASE[relation]} ${theObject(anchor)}`;
  return {
    kind: "starpathPositionPicture",
    prompt: `Which picture shows ${clueText}?`,
    speakText: `Which picture shows ${clueText}? Look at where ${theObject(subject)} is in each picture.`,
    target,
    options: shuffled.map((scene) => omit(scene, "isCorrect")),
    correctOptionId: correct.id,
    feedback: {
      // Lessons show this as one scene to place the object in, not pictures to choose from.
      correct: `Yes! That is ${clueText}.`,
      wrong: `Put ${clueText}.`,
    },
  };
}

// ── Who Is There? ────────────────────────────────────────────────────────────
// Three characters around one shared reference; the child finds who is in the named place.
const CHARACTERS: PositionObjectId[] = ["explorer", "geospin", "alien"];

export function whoIsTask(round: number, target: number, anchors: PositionObjectId[]): PracticeTask {
  const anchor = anchors[round % anchors.length]!;
  const spots: Array<{ relation: PositionRelation; side?: "left" | "right" }> = [
    { relation: "above" },
    { relation: "below" },
    { relation: "beside", side: round % 2 === 0 ? "right" : "left" },
  ];
  const placements = seededOrder(CHARACTERS, `who-${round}-${target}`).map((character, index) => ({
    id: `who-${target}-${character}`,
    object: character,
    relation: spots[index]!.relation,
    side: spots[index]!.side,
  }));
  const asked = placements[round % placements.length]!;
  const where = `${RELATION_PHRASE[asked.relation]} ${theObject(anchor)}`;
  return {
    kind: "starpathPositionFind",
    prompt: `Who is ${where}?`,
    speakText: `Who is ${where}? Tap them.`,
    target,
    anchorObject: anchor,
    placements,
    correctId: asked.id,
    feedback: {
      correct: `Yes! ${theObject(asked.object, { capital: true })} is ${where}.`,
      wrong: `Find ${theObject(anchor)} first, then look ${RELATION_PHRASE[asked.relation]} it.`,
    },
  };
}

// ── Hidden Treasure ──────────────────────────────────────────────────────────
// Two clues: first a landmark, then the hidden treasure crystal. Each object shows twice, in the
// right spot and a wrong one, so the child must use the position word every time. The four spots
// never overlap (CLASHING_SPOTS): the treasure hides behind (landmark below) or in front (landmark
// above) of the planet, or inside the cave, and the wrong copies wait beside it.
const TREASURE_ANCHORS: PositionObjectId[] = ["planet", "rocket", "moon", "flag"];
const TREASURE_LANDMARKS: PositionObjectId[] = ["star", "alien", "satellite", "moon", "rocket", "flag"];
type Spot = { relation: PositionRelation; side?: "left" | "right" };

export function treasureHuntTask(round: number, target: number, hideout: "by-planet" | "inside-cave"): PracticeTask {
  const inCave = hideout === "inside-cave";
  const anchor: PositionObjectId = inCave ? "cave" : TREASURE_ANCHORS[round % TREASURE_ANCHORS.length]!;
  const landmark = TREASURE_LANDMARKS.filter((object) => object !== anchor)[(round + 2) % (TREASURE_LANDMARKS.length - 1)]!;
  const near: "left" | "right" = round % 2 === 0 ? "right" : "left";
  const far: "left" | "right" = near === "right" ? "left" : "right";
  const behind = round % 3 !== 2;
  // [landmark spot, landmark copy, treasure spot, treasure copy]
  const spots: [Spot, Spot, Spot, Spot] = inCave
    ? [{ relation: "below" }, { relation: "beside", side: near }, { relation: "inside" }, { relation: "above" }]
    : behind
      ? [{ relation: "below" }, { relation: "beside", side: near }, { relation: "behind" }, { relation: "beside", side: far }]
      : [{ relation: "above" }, { relation: "beside", side: near }, { relation: "in-front" }, { relation: "beside", side: far }];
  // Half the time the landmark is the one beside, and its copy takes the other place.
  const [landmarkAt, landmarkCopy] = round % 4 < 2 ? [spots[0], spots[1]] : [spots[1], spots[0]];
  const [treasureAt, treasureCopy] = [spots[2], spots[3]];
  const placements = [
    { id: `treasure-${target}-0`, object: landmark, ...landmarkAt },
    { id: `treasure-${target}-landmark-decoy`, object: landmark, ...landmarkCopy },
    { id: `treasure-${target}-1`, object: "crystal" as PositionObjectId, ...treasureAt },
    { id: `treasure-${target}-crystal-decoy`, object: "crystal" as PositionObjectId, ...treasureCopy },
  ];
  const landmarkClue = `${theObject(landmark)} ${RELATION_PHRASE[landmarkAt.relation]} ${theObject(anchor)}`;
  const treasureWhere = `${RELATION_PHRASE[treasureAt.relation]} ${theObject(anchor)}`;
  return {
    kind: "starpathPositionSequence",
    prompt: "Find Geospin's hidden treasure.",
    speakText: "Geospin hid a treasure crystal. Follow the two clues to find it.",
    target,
    anchorObject: anchor,
    placements,
    steps: [
      { instruction: `Clue 1: Tap ${landmarkClue}.`, speakText: `Clue 1. Tap ${landmarkClue}.`, targetId: `treasure-${target}-0` },
      { instruction: `Clue 2: The treasure is ${treasureWhere}. Tap it.`, speakText: `Clue 2. The treasure is ${treasureWhere}. Tap it.`, targetId: `treasure-${target}-1` },
    ],
    feedback: {
      correct: "You found the hidden treasure!",
      wrong: "Find the object in the clue, then look where the clue says.",
    },
  };
}

// ── Follow the Clues ─────────────────────────────────────────────────────────
// Three clues about two objects. As in Hidden Treasure, each clue object shows twice, in the right
// spot and a wrong one, so only the position word finds it. Both beside spots hold one of them, so
// the beside clue sends the child back to an object they have already found somewhere else.
export function followCluesTask(round: number, target: number, variant: "clues" | "mission"): PracticeTask {
  const anchor = pickDistinct(round + 1, 1, [])[0]!;
  const [first, second] = pickDistinct(round + 3, 2, [anchor]) as [PositionObjectId, PositionObjectId];
  // The mission uses behind, so nothing sits above: a behind object peeks up into that spot (CLASHING_SPOTS).
  const [firstAt, secondAt]: [PositionRelation, PositionRelation] = variant === "clues" ? ["above", "below"] : ["below", "behind"];
  const firstSide: "left" | "right" = round % 2 === 0 ? "right" : "left";
  const besideObject = round % 4 < 2 ? first : second;
  const id = (name: string) => `seq-${target}-${name}`;
  const placements = [
    { id: id("first"), object: first, relation: firstAt, side: undefined },
    { id: id("second"), object: second, relation: secondAt, side: undefined },
    { id: besideObject === first ? id("beside") : id("decoy"), object: first, relation: "beside" as const, side: firstSide },
    { id: besideObject === second ? id("beside") : id("decoy"), object: second, relation: "beside" as const, side: oppositeSide(firstSide) },
  ];
  const order = variant === "clues" ? ["first", "second", "beside"] : ["first", "beside", "second"];
  const steps = order.map((name) => {
    const placement = placements.find((candidate) => candidate.id === id(name))!;
    const clue = `${theObject(placement.object)} ${RELATION_PHRASE[placement.relation]} ${theObject(anchor)}`;
    return { instruction: `Tap ${clue}.`, speakText: `Tap ${clue}.`, targetId: placement.id };
  });
  return {
    kind: "starpathPositionSequence",
    prompt: variant === "clues" ? "Follow Geospin's clues." : "Complete the explorer mission.",
    speakText:
      variant === "clues"
        ? "Follow the clues one at a time. Read each clue and tap the right object."
        : "Complete the mission. Follow each positional clue in order to help Geospin.",
    target,
    anchorObject: anchor,
    placements,
    steps,
    feedback: {
      correct: variant === "clues" ? "Every clue solved!" : "Mission complete, Explorer!",
      wrong: "Find the object in the clue first, then look where the clue says.",
    },
  };
}
