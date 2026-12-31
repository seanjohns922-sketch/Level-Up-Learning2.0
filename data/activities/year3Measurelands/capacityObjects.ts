// Shared Year 3 capacity object pool — familiar containers with the unit a good
// measurer would choose and a realistic capacity in that unit. Emoji MATCHES the
// label. Used across Week 4 (Capacity Lab) L1–L3. A container with no fitting emoji (a watering can, a
// water bottle) carries its picture in `image`, and cards and replays show the picture instead.

export type CapObject = { label: string; emoji: string; image?: string; unit: "mL" | "L"; capacity: number };

/** How a card shows the container: its name, its emoji, and its picture when it has one. */
export const capacityLook = (o: CapObject): { label: string; emoji: string; image?: string } => ({ label: o.label, emoji: o.emoji, ...(o.image ? { image: o.image } : {}) });

export const ML_OBJECTS: CapObject[] = [
  { label: "teaspoon", emoji: "🥄", unit: "mL", capacity: 5 },
  { label: "medicine cup", emoji: "💧", unit: "mL", capacity: 20 },
  { label: "baby bottle", emoji: "🍼", unit: "mL", capacity: 150 },
  { label: "glass of milk", emoji: "🥛", unit: "mL", capacity: 200 },
  { label: "mug", emoji: "☕", unit: "mL", capacity: 250 },
  { label: "juice box", emoji: "🧃", unit: "mL", capacity: 250 },
  { label: "cup", emoji: "🥤", unit: "mL", capacity: 300 },
  { label: "drink can", emoji: "🥫", unit: "mL", capacity: 375 },
];

export const L_OBJECTS: CapObject[] = [
  { label: "kettle", emoji: "🫖", unit: "L", capacity: 2 },
  // The picture is a drink bottle you carry, so it holds about 1 L.
  { label: "water bottle", emoji: "💧", image: "/images/measurelands/containers-3d/bottle.png", unit: "L", capacity: 1 },
  { label: "cooking pot", emoji: "🍲", unit: "L", capacity: 5 },
  { label: "watering can", emoji: "💧", image: "/images/measurelands/containers-3d/watering-can.png", unit: "L", capacity: 8 },
  { label: "bucket", emoji: "🪣", unit: "L", capacity: 10 },
  { label: "fish tank", emoji: "🐟", unit: "L", capacity: 60 },
  { label: "bathtub", emoji: "🛁", unit: "L", capacity: 150 },
  { label: "barrel", emoji: "🛢️", unit: "L", capacity: 200 },
];

export const ALL_CAP_OBJECTS: CapObject[] = [...ML_OBJECTS, ...L_OBJECTS];
