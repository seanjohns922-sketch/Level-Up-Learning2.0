import type { AdventureTopStyle } from "./adventure-outfits";
import type { RealmTopStyle } from "./realm-outfits";

/**
 * The explorer's look. Every part (face, hair, clothes, hat, glasses, cape, backpack, held gear) is a
 * field on `AvatarOutfit`, so the free outfit page and shop items can change it without touching any
 * world code. A shop "avatar" item ships a partial AvatarOutfit in its metadata; equipping it merges
 * those fields over the student's free look. The 3D explorer (ExplorerAvatar) draws it everywhere;
 * StudentAvatar is its picture for flat screens.
 */

export type HairStyle =
  | "short"
  | "tuft"
  | "swept"
  | "long"
  | "ponytail"
  | "bun"
  | "buzz"
  | "afro"
  | "curls"
  | "braids"
  | "sidepart"
  | "pigtails"
  | "bob"
  | "spiky"
  | "fade"
  | "locs"
  | "twists"
  | "waves"
  | "curlyPony"
  | "spaceBuns"
  | "fluffy"
  | "mohawk"
  | "longCurls"
  | "messy"
  | "halfUp"
  | "bald";
export type HatStyle = "none" | "beanie" | "cap" | "explorer" | "crown" | "wizard" | "knight" | "astronaut";
export type GlassesStyle = "none" | "round" | "shades" | "visor";
export type CapeStyle = "none" | "hero" | "royal";
export type BackpackStyle = "none" | "explorer" | "rocket";
/** Base body silhouette. "neutral" = trousers look, "dress" = flared skirt look. */
export type BodyType = "neutral" | "dress";
/** Free face expression (eyes + mouth, plus freckles / rosy cheeks add-ons). */
export type FaceType = "smile" | "bigSmile" | "happy" | "determined" | "freckles" | "rosy" | "wink" | "calm" | "confident"
  | "cute" | "surprised" | "cheeky" | "sleepy" | "starry" | "braces" | "laugh" | "shy" | "focused" | "hearts" | "kind" | "gappy";
/** Clothing garment shapes (each occupies one equipment slot). */
export type TopStyle = AdventureTopStyle | RealmTopStyle | "hoodie" | "tshirt" | "jumper" | "polo" | "jacket" | "dress";
export type BottomStyle = "joggers" | "shorts" | "jeans" | "trackpants" | "skirt" | "leggings";
export type ShoeStyle = "sneakers" | "boots" | "sandals" | "hightops";

export type AvatarOutfit = {
  body?: BodyType;
  face?: FaceType;
  top?: TopStyle;
  bottom?: BottomStyle;
  shoeStyle?: ShoeStyle;
  skin?: string;
  skinShade?: string;
  hair?: string;
  hairShade?: string;
  hairStyle?: HairStyle;
  shirt?: string;
  shirtTrim?: string;
  pants?: string;
  shoes?: string;
  hat?: HatStyle;
  hatColor?: string;
  glasses?: GlassesStyle;
  glassesColor?: string;
  cape?: CapeStyle;
  capeColor?: string;
  backpack?: BackpackStyle;
  backpackColor?: string;
  /** Held item (weapon) key from WEAPONS, or "none". */
  held?: string;
  heldColor?: string;
  /** @deprecated retained for older saved outfits — dedicated fields above supersede it. */
  accessory?: "none" | "backpack" | "glasses";
};

export const DEFAULT_OUTFIT: Required<AvatarOutfit> = {
  body: "neutral",
  face: "smile",
  top: "hoodie",
  bottom: "joggers",
  shoeStyle: "sneakers",
  skin: "#f1c8a6",
  skinShade: "#d6a07a",
  hair: "#4a2e1c",
  hairShade: "#2e1a0e",
  hairStyle: "swept",
  shirt: "#1d4ed8",
  shirtTrim: "#93c5fd",
  pants: "#111827",
  shoes: "#f8fafc",
  hat: "none",
  hatColor: "#ef4444",
  glasses: "none",
  glassesColor: "#1f2937",
  cape: "none",
  capeColor: "#7c3aed",
  backpack: "none",
  backpackColor: "#f59e0b",
  held: "none",
  heldColor: "",
  accessory: "none",
};

/**
 * A student's whole explorer look with every slot filled in. Old saved looks from before clothing
 * slots stored body "dress" with no top; those wear the dress.
 */
export function completeOutfit(outfit?: AvatarOutfit): Required<AvatarOutfit> {
  const complete = { ...DEFAULT_OUTFIT, ...(outfit ?? {}) };
  if (complete.body === "dress" && outfit?.top === undefined) complete.top = "dress";
  return complete;
}
