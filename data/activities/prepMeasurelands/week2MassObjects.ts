import type { PracticeTask } from "@/data/activities/year1/practice-task";

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type CompareObject = CompareTask["objects"][number];
type BalanceTask = Extract<PracticeTask, { kind: "balanceScale" }>;
type BalanceItem = BalanceTask["leftItems"][number];

const BASE = "/images/measurelands/week2-3d";

export type Week2MassThing = {
  id: string;
  label: string;
  icon: string;
  imageSrc: string;
  weight: number;
};

export type Week2MassSet = {
  setId: string;
  items: Week2MassThing[];
};

// Every object has its own hidden weight, ordered like real life. Two different objects
// must never tie: the scale would sit level for a pair the lesson calls unbalanced, and
// an order task would expect one of two equal objects first. No coins: money is only ever
// shown as real Australian coins and notes, and this week does not teach money.
export const WEEK2_MASS_OBJECTS = {
  feather: { id: "feather", label: "Feather", icon: "🪶", imageSrc: `${BASE}/feather-v2.png`, weight: 1 },
  leaf: { id: "leaf", label: "Leaf", icon: "🍃", imageSrc: `${BASE}/leaf.png`, weight: 2 },
  pencil: { id: "pencil", label: "Pencil", icon: "✏️", imageSrc: `${BASE}/pencil.png`, weight: 4 },
  spoon: { id: "spoon", label: "Spoon", icon: "🥄", imageSrc: `${BASE}/spoon.png`, weight: 5 },
  apple: { id: "apple", label: "Apple", icon: "🍎", imageSrc: `${BASE}/apple.png`, weight: 6 },
  backpack: { id: "backpack", label: "Backpack", icon: "🎒", imageSrc: `${BASE}/backpack.png`, weight: 7 },
  boot: { id: "boot", label: "Boot", icon: "🥾", imageSrc: `${BASE}/boot.png`, weight: 8 },
  bucket: { id: "bucket", label: "Bucket", icon: "🪣", imageSrc: `${BASE}/bucket.png`, weight: 9 },
  chair: { id: "chair", label: "Chair", icon: "🪑", imageSrc: `${BASE}/chair.png`, weight: 10 },
  rock: { id: "rock", label: "Rock", icon: "🪨", imageSrc: `${BASE}/rock.png`, weight: 11 },
  watermelon: { id: "watermelon", label: "Watermelon", icon: "🍉", imageSrc: `${BASE}/watermelon.png`, weight: 12 },
} as const satisfies Record<string, Week2MassThing>;

export const WEEK2_LIGHT_OBJECTS: Week2MassThing[] = [
  WEEK2_MASS_OBJECTS.feather,
  WEEK2_MASS_OBJECTS.leaf,
  WEEK2_MASS_OBJECTS.pencil,
  WEEK2_MASS_OBJECTS.spoon,
  WEEK2_MASS_OBJECTS.apple,
];

export const WEEK2_HEAVY_OBJECTS: Week2MassThing[] = [
  WEEK2_MASS_OBJECTS.backpack,
  WEEK2_MASS_OBJECTS.boot,
  WEEK2_MASS_OBJECTS.bucket,
  WEEK2_MASS_OBJECTS.chair,
  WEEK2_MASS_OBJECTS.rock,
  WEEK2_MASS_OBJECTS.watermelon,
];

// "Is it heavy or light?" asks for an absolute judgement, so it only uses objects no child
// would argue about. The comparison tasks keep the wider pools above.
export const WEEK2_SORT_LIGHT_OBJECTS: Week2MassThing[] = [WEEK2_MASS_OBJECTS.feather, WEEK2_MASS_OBJECTS.leaf, WEEK2_MASS_OBJECTS.pencil];
export const WEEK2_SORT_HEAVY_OBJECTS: Week2MassThing[] = [WEEK2_MASS_OBJECTS.chair, WEEK2_MASS_OBJECTS.rock, WEEK2_MASS_OBJECTS.watermelon];

export const WEEK2_TRIO_SETS: Week2MassSet[] = [
  {
    setId: "feather-apple-backpack",
    items: [WEEK2_MASS_OBJECTS.feather, WEEK2_MASS_OBJECTS.apple, WEEK2_MASS_OBJECTS.backpack],
  },
  {
    setId: "leaf-boot-rock",
    items: [WEEK2_MASS_OBJECTS.leaf, WEEK2_MASS_OBJECTS.boot, WEEK2_MASS_OBJECTS.rock],
  },
  {
    setId: "leaf-spoon-bucket",
    items: [WEEK2_MASS_OBJECTS.leaf, WEEK2_MASS_OBJECTS.spoon, WEEK2_MASS_OBJECTS.bucket],
  },
  {
    setId: "pencil-chair-watermelon",
    items: [WEEK2_MASS_OBJECTS.pencil, WEEK2_MASS_OBJECTS.chair, WEEK2_MASS_OBJECTS.watermelon],
  },
  {
    setId: "feather-apple-watermelon",
    items: [WEEK2_MASS_OBJECTS.feather, WEEK2_MASS_OBJECTS.apple, WEEK2_MASS_OBJECTS.watermelon],
  },
];

export const WEEK2_QUAD_SETS: Week2MassSet[] = [
  {
    setId: "feather-apple-backpack-watermelon",
    items: [WEEK2_MASS_OBJECTS.feather, WEEK2_MASS_OBJECTS.apple, WEEK2_MASS_OBJECTS.backpack, WEEK2_MASS_OBJECTS.watermelon],
  },
  {
    setId: "leaf-spoon-boot-rock",
    items: [WEEK2_MASS_OBJECTS.leaf, WEEK2_MASS_OBJECTS.spoon, WEEK2_MASS_OBJECTS.boot, WEEK2_MASS_OBJECTS.rock],
  },
  {
    setId: "pencil-apple-bucket-chair",
    items: [WEEK2_MASS_OBJECTS.pencil, WEEK2_MASS_OBJECTS.apple, WEEK2_MASS_OBJECTS.bucket, WEEK2_MASS_OBJECTS.chair],
  },
  {
    setId: "feather-pencil-apple-watermelon",
    items: [WEEK2_MASS_OBJECTS.feather, WEEK2_MASS_OBJECTS.pencil, WEEK2_MASS_OBJECTS.apple, WEEK2_MASS_OBJECTS.watermelon],
  },
];

export const WEEK2_BALANCE_OBJECTS: Week2MassThing[] = [
  WEEK2_MASS_OBJECTS.apple,
  WEEK2_MASS_OBJECTS.backpack,
  WEEK2_MASS_OBJECTS.boot,
  WEEK2_MASS_OBJECTS.bucket,
  WEEK2_MASS_OBJECTS.chair,
  WEEK2_MASS_OBJECTS.feather,
  WEEK2_MASS_OBJECTS.leaf,
  WEEK2_MASS_OBJECTS.pencil,
  WEEK2_MASS_OBJECTS.rock,
  WEEK2_MASS_OBJECTS.spoon,
  WEEK2_MASS_OBJECTS.watermelon,
];

export function toWeek2MassCompareObject(
  thing: Week2MassThing,
  accent: CompareObject["accent"],
  suffix = "",
): CompareObject {
  return {
    id: `${thing.id}${suffix}`,
    label: thing.label,
    icon: thing.icon,
    imageSrc: thing.imageSrc,
    compareValue: thing.weight,
    axis: "mass",
    accent,
  };
}

export function toWeek2BalanceItem(thing: Week2MassThing, suffix = ""): BalanceItem {
  return {
    id: `${thing.id}${suffix}`,
    label: thing.label,
    icon: thing.icon,
    imageSrc: thing.imageSrc,
    weight: thing.weight,
  };
}
