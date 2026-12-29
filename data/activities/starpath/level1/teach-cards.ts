import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { PracticeTask, StarpathShape, StarpathTeachCard } from "@/data/activities/year1/practice-task";
import { colourFor } from "./shared";

// Level 1 warm-up teach cards, one set per lesson, so each warm-up teaches what its lesson
// practises. Lessons without a set here keep their variant's own cards.

/** A teach-card shape in palette colour `colour`, turned by `rotation` degrees and drawn at `scale`. */
const shape = (name: StarpathShape, colour: number, rotation = 0, scale = 1) => ({ shape: name, colour: colourFor(colour), rotation, scale });

const SHAPE_HUNT_START: StarpathTeachCard[] = [
  { title: "One shape at a time", tip: "Find all the triangles first, then the next shape.", shapes: [shape("triangle", 2), shape("triangle", 2, 35)] },
  { title: "Look inside the picture", tip: "A roof can be a triangle. A door can be a rectangle.", shapes: [shape("triangle", 2), shape("rectangle", 4)] },
];

export const LEVEL_ONE_TEACH_CARDS: Record<string, StarpathTeachCard[]> = {
  "y1-space-w1-l3": [
    { title: "Count the sides", tip: "A triangle has 3 straight sides and 3 corners.", shapes: [shape("triangle", 2)] },
    { title: "Round or straight?", tip: "Circles and ovals have no straight sides.", shapes: [shape("circle", 0), shape("oval", 1, 20)] },
    { title: "Use every clue", tip: "Squares and rectangles both have 4 sides. Are the sides all equal?", shapes: [shape("square", 3), shape("rectangle", 4)] },
  ],
  "y1-space-w2-l1": [
    { title: "No straight sides", tip: "Circles and ovals go in this family.", shapes: [shape("circle", 0), shape("oval", 1, 20)] },
    { title: "3 straight sides", tip: "Every triangle goes in this family.", shapes: [shape("triangle", 2), shape("triangle", 4, 40)] },
    { title: "4 straight sides", tip: "Squares and rectangles go in this family.", shapes: [shape("square", 3), shape("rectangle", 4)] },
  ],
  "y1-space-w2-l2": [
    { title: "Look at every shape", tip: "A rule must be true for every shape in the group.", shapes: [shape("triangle", 2), shape("square", 3), shape("rectangle", 4)] },
    { title: "A round family", tip: "Every shape here is round.", shapes: [shape("circle", 0), shape("oval", 1, 20)] },
    { title: "A corner family", tip: "Every shape here has corners.", shapes: [shape("triangle", 2), shape("square", 3)] },
  ],
  "y1-space-w2-l3": [
    { title: "Sorted by colour", tip: "These shapes are grouped by their colour.", shapes: [shape("circle", 4), shape("triangle", 4)] },
    { title: "Sort another way", tip: "Count the sides instead. The groups change.", shapes: [shape("square", 3), shape("rectangle", 0)] },
    { title: "Both ways work", tip: "One set of shapes can be sorted more than one way.", shapes: [shape("circle", 0), shape("triangle", 2), shape("square", 3)] },
  ],
  "y1-space-w3-l1": [
    ...SHAPE_HUNT_START,
    { title: "Count as you find", tip: "Say a number for each shape you tap: 1, 2, 3.", shapes: [shape("circle", 0), shape("circle", 0), shape("circle", 0)] },
  ],
  "y1-space-w3-l2": [
    ...SHAPE_HUNT_START,
    { title: "Search the whole picture", tip: "Busy pictures hide small shapes. Look in every part.", shapes: [shape("square", 3, 0, 0.6), shape("circle", 0, 0, 0.6), shape("square", 3, 0, 0.6)] },
  ],
  "y1-space-w3-l3": [
    ...SHAPE_HUNT_START,
    { title: "Count again", tip: "Count the shapes you found once more before you move on.", shapes: [shape("rectangle", 4), shape("rectangle", 4)] },
  ],
  "y1-space-w5-l1": [
    { title: "Start at the glowing star", tip: "That corner is where your shape begins.", shapes: [shape("triangle", 2)] },
    { title: "Join the corners", tip: "Go around the outside, one corner at a time.", shapes: [shape("square", 3)] },
    { title: "Close the shape", tip: "Finish back at the start to close the shape.", shapes: [shape("rectangle", 4)] },
  ],
  "y1-space-w5-l2": [
    { title: "Find the gap", tip: "Look for the side that is missing.", shapes: [shape("square", 3)] },
    { title: "Pick the two corners", tip: "Tap the corners at each end of the gap.", shapes: [shape("triangle", 2)] },
    { title: "Close the gap", tip: "The new side finishes the shape.", shapes: [shape("rectangle", 4)] },
  ],
  "y1-space-w5-l3": [
    { title: "Count the sides", tip: "3 sides make a triangle. 4 sides can make a square or a rectangle.", shapes: [shape("triangle", 2), shape("square", 3)] },
    { title: "Size does not change it", tip: "A big square and a small square are both squares.", shapes: [shape("square", 3), shape("square", 0, 0, 0.6)] },
    { title: "Turning does not change it", tip: "A turned square is still a square.", shapes: [shape("square", 3), shape("square", 1, 45)] },
  ],
  "y1-space-w7-l1": [
    { title: "Follow each step", tip: "Move one square for each arrow.", arrows: [{ direction: "up" }, { direction: "right" }, { direction: "up" }] },
    { title: "Spot the wrong step", tip: "One arrow sends the rover the wrong way.", arrows: [{ direction: "up" }, { direction: "down", wrong: true }, { direction: "up" }] },
    { title: "Fix it", tip: "Change the wrong arrow so the route reaches the goal.", arrows: [{ direction: "up" }, { direction: "up" }, { direction: "up" }] },
  ],
  "y1-space-w7-l2": [
    { title: "Read the start", tip: "Some moves are already there for you.", arrows: [{ direction: "right" }, { direction: "right" }] },
    { title: "Add what is missing", tip: "Add the moves the route still needs.", arrows: [{ direction: "right" }, { direction: "right" }, { direction: "up" }, { direction: "up" }] },
    { title: "Run it to test", tip: "Watch the rover. Did it reach the goal?", arrows: [{ direction: "right" }, { direction: "up" }] },
  ],
  "y1-space-w7-l3": [
    { title: "Test the route", tip: "Follow every arrow from the start.", arrows: [{ direction: "left" }, { direction: "up" }, { direction: "left" }] },
    { title: "Find the problem", tip: "A wrong arrow or a missing move stops the rover.", arrows: [{ direction: "left" }, { direction: "right", wrong: true }, { direction: "left" }] },
    { title: "Improve it", tip: "Fix the route, then run it again.", arrows: [{ direction: "left" }, { direction: "left" }, { direction: "left" }] },
  ],
  "y1-space-w8-l1": [
    { title: "Shape families", tip: "Count the straight sides to find a shape's family.", shapes: [shape("triangle", 2), shape("square", 3)] },
    { title: "Same shape, new look", tip: "Colour, size and turning do not change a shape.", shapes: [shape("rectangle", 4), shape("rectangle", 0, 30, 0.7)] },
    { title: "Shapes in pictures", tip: "Pictures and objects are made from shapes.", shapes: [shape("circle", 0), shape("rectangle", 4)] },
  ],
};

type IntroVariant = Extract<PracticeTask, { kind: "starpathShapeIntro" }>["variant"];

/** A Level 1 lesson's warm-up: its own teach cards when it has a set, otherwise the variant's cards. */
export function lessonTeaching(lessonId: string, variant: IntroVariant, heading: string, prompt: string, speakText: string): RealmLessonTaskSet["teaching"] {
  const cards = LEVEL_ONE_TEACH_CARDS[lessonId];
  let target = 0;
  return () => ({ kind: "starpathShapeIntro", scene: "intro", variant, heading, prompt, speakText, ...(cards ? { cards } : {}), target: ++target });
}
