import type { FaceType, HairStyle } from "@/lib/avatar/outfit";

/** Every free hairstyle, in the order the outfit page shows them, with the name kids see. */
export const HAIR_STYLE_OPTIONS: ReadonlyArray<readonly [HairStyle, string]> = [
  ["swept", "Swept"], ["short", "Short"], ["sidepart", "Side Part"], ["tuft", "Tuft"], ["spiky", "Spiky"],
  ["mohawk", "Mohawk"], ["messy", "Messy"], ["fluffy", "Fluffy"], ["curls", "Curly"], ["afro", "Afro"],
  ["buzz", "Buzz"], ["fade", "Textured Fade"], ["waves", "Waves"], ["locs", "Locs"], ["twists", "Twists"],
  ["bob", "Bob"], ["long", "Long"], ["longCurls", "Long Curls"], ["halfUp", "Half Up"], ["ponytail", "Ponytail"],
  ["curlyPony", "Curly Ponytail"], ["pigtails", "Pigtails"], ["braids", "Braids"], ["bun", "Top Knot"],
  ["spaceBuns", "Double Buns"], ["bald", "Bald"],
];

/** Every free face, in the order the outfit page shows them, with the name kids see. */
export const FACE_OPTIONS: ReadonlyArray<readonly [FaceType, string]> = [
  ["smile", "Smile"], ["bigSmile", "Big Grin"], ["happy", "Happy"], ["laugh", "Laughing"], ["rosy", "Sweet"],
  ["cute", "Sparkle Eyes"], ["kind", "Kind"], ["shy", "Shy"], ["wink", "Smirk"], ["cheeky", "Cheeky"],
  ["confident", "Cool"], ["determined", "Determined"], ["focused", "Focused"], ["calm", "Calm"], ["sleepy", "Relaxed"],
  ["surprised", "Surprised"], ["starry", "Star Eyes"], ["hearts", "Heart Eyes"], ["freckles", "Freckles"],
  ["braces", "Braces"], ["gappy", "Gap Tooth"],
];
