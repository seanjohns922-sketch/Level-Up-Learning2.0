"use client";
import { wallets } from "./confirmed-economy";
import { ADVENTURE_OUTFIT_CATALOGUE, adventureOutfit } from "@/lib/avatar/adventure-outfits";

import { realmOutfit } from "@/lib/avatar/realm-outfits";
import { REALM_OUTFIT_CATALOGUE } from "@/lib/avatar/realm-outfit-catalogue";
import { supabase } from "@/lib/supabase";
import { EXPLORER_XP_LEVEL_BASE, getExplorerRankTitle } from "@/data/explorer-ranks";
import { isDemoPreviewMode } from "@/lib/demo-mode";
import { claimXpRewards } from "@/lib/xp-quests";
import type { AvatarOutfit } from "@/lib/avatar/outfit";

/** Equip slots that make up a layered avatar (base look + these stack on top). */
export const AVATAR_LAYER_SLOTS = [
  "avatar_outfit",
  "top",
  "bottom",
  "footwear",
  "avatar_hat",
  "avatar_glasses",
  "avatar_cape",
  "avatar_backpack",
  "avatar_hand",
] as const;
export type AvatarLayerSlot = (typeof AVATAR_LAYER_SLOTS)[number];

/** Fields a student can freely set on their base look (no XP). */
export const AVATAR_BASE_KEYS = [
  "body",
  "face",
  "top",
  "bottom",
  "shoeStyle",
  "skin",
  "skinShade",
  "hair",
  "hairShade",
  "hairStyle",
  "shirt",
  "shirtTrim",
  "pants",
  "shoes",
] as const;

export type EconomyCategory =
  | "avatar"
  | "pet"
  | "home"
  | "background"
  | "decoration"
  | "collectible"
  | "trail"
  | "emote"
  | "nameplate"
  | "title"
  | "victory_effect";

export type EconomyRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export type EconomyItem = {
  item_key: string;
  name: string;
  description: string;
  category: EconomyCategory;
  realm_id: "number" | "measurement" | null;
  rarity: EconomyRarity;
  price: number | null;
  firstBuild?: boolean;
  icon: string;
  accent: string;
  purchasable: boolean;
  discoverable: boolean;
  active: boolean;
  sort_order: number;
  metadata: Record<string, unknown>;
};

export type EconomyState = {
  wallet: { xp_earned: number; xp_spent: number; xp_balance: number; essence: number };
  items: EconomyItem[];
  inventory: Array<{ item_key: string; acquired_at: string; acquisition_type: string }>;
  equipped: Record<string, string>;
  /** Free base look (skin tone, hairstyle, hair + clothing colour). */
  avatarBase: AvatarOutfit;
};

export type ExplorerRank = {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progressPercent: number;
};

export const EMPTY_ECONOMY: EconomyState = {
  wallet: { xp_earned: 0, xp_spent: 0, xp_balance: 0, essence: 0 },
  items: [],
  inventory: [],
  equipped: {},
  avatarBase: {},
};

function normalizeEconomyState(value: unknown): EconomyState {
  if (!value || typeof value !== "object") return EMPTY_ECONOMY;
  const row = value as Partial<EconomyState> & { avatar_base?: AvatarOutfit; first_build_keys?: string[] };
  const offers = new Set(Array.isArray(row.first_build_keys) ? row.first_build_keys : []);
  const base = row.avatar_base ?? row.avatarBase;
  return {
    wallet: {
      xp_earned: Number(row.wallet?.xp_earned ?? 0),
      xp_spent: Number(row.wallet?.xp_spent ?? 0),
      xp_balance: Number(row.wallet?.xp_balance ?? 0),
      essence: Number(row.wallet?.essence ?? 0),
    },
    items: Array.isArray(row.items) ? row.items.map(item =>
      offers.has(item.item_key) ? { ...item, price: 40, firstBuild: true } : item
    ) : [],
    inventory: Array.isArray(row.inventory) ? row.inventory : [],
    equipped: row.equipped && typeof row.equipped === "object" ? row.equipped : {},
    avatarBase: base && typeof base === "object" ? base : {},
  };
}

// ── Demo Preview economy ────────────────────────────────────────────────────
// Demo Preview mode has no real student wallet, so the economy is synthesised
// client-side with effectively unlimited XP. Avatar/home rewards remain owned
// for review; central-world rewards must be purchased in demo so the
// buy -> place -> view-in-world loop can be tested.
const DEMO_BASE_STORAGE_KEY = "lul:demo-preview:avatar_base_v1";
const DEMO_EQUIPPED_STORAGE_KEY = "lul:demo-preview:equipped_v1";
const DEMO_PURCHASED_STORAGE_KEY = "lul:demo-preview:purchased_v1";
export const DEMO_WALLET = { xp_earned: 999999, xp_spent: 0, xp_balance: 999999, essence: 999 };

function readDemoJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeDemoJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function demoSlotFor(item: EconomyItem | undefined): string | null {
  if (!item) return null;
  return (item.metadata as { slot?: string })?.slot ?? item.category;
}

/** Demo mode owns every world item, home, ride and build kit (at its top level), so every object
 * can be shown. Only the premium upgrade steps stay to be bought, so the Upgrade button can be shown too. */
function demoKeepsToBuy(item: EconomyItem) {
  return typeof (item.metadata as { premiumHomeLevel?: unknown }).premiumHomeLevel === "number";
}

function readDemoPurchasedKeys() {
  return new Set(readDemoJson<string[]>(DEMO_PURCHASED_STORAGE_KEY, []));
}

function writeDemoPurchasedKeys(keys: Set<string>) {
  writeDemoJson(DEMO_PURCHASED_STORAGE_KEY, Array.from(keys).sort());
}

export function resetDemoEconomyPreview() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEMO_PURCHASED_STORAGE_KEY);
  window.localStorage.removeItem(DEMO_EQUIPPED_STORAGE_KEY);
}

/** Full active catalogue (no student context). Used to build the demo economy. */
export async function fetchEconomyCatalog(): Promise<EconomyItem[]> {
  const { data, error } = await supabase.rpc("get_economy_catalog_secure");
  if (error) throw error;
  return Array.isArray(data) ? (data as EconomyItem[]) : [];
}

function buildDemoEconomyState(items: EconomyItem[]): EconomyState {
  const now = new Date().toISOString();
  const equipped = readDemoJson<Record<string, string>>(DEMO_EQUIPPED_STORAGE_KEY, {});
  const purchased = readDemoPurchasedKeys();
  const inventory = items
    .filter((item) => !demoKeepsToBuy(item) || purchased.has(item.item_key) || Object.values(equipped).includes(item.item_key))
    .map((item) => ({ item_key: item.item_key, acquired_at: now, acquisition_type: "demo" }));
  return {
    wallet: { ...DEMO_WALLET },
    items,
    inventory,
    equipped,
    avatarBase: readDemoJson<AvatarOutfit>(DEMO_BASE_STORAGE_KEY, {}),
  };
}

function mergeEconomyItems(items: EconomyItem[], fallbackItems: EconomyItem[]) {
  const merged = new Map([...REALM_OUTFIT_CATALOGUE, ...ADVENTURE_OUTFIT_CATALOGUE, ...fallbackItems].map((item) => [item.item_key, item]));
  for (const item of items) merged.set(item.item_key, item);
  return Array.from(merged.values());
}

export async function fetchDemoEconomy(fallbackItems: EconomyItem[] = []): Promise<EconomyState> {
  let catalog: EconomyItem[] = [];
  try {
    catalog = await fetchEconomyCatalog();
  } catch {
    // Demo review must still work before a catalogue migration is deployed.
  }
  return buildDemoEconomyState(mergeEconomyItems(catalog, fallbackItems));
}

/**
 * Compose the rendered avatar from the free base look plus every equipped
 * avatar layer (outfit, hat, glasses, cape, backpack). Later layers win, so an
 * equipped outfit overrides the base clothing colour while the hat/cape/etc.
 * stack independently.
 */
export function mergeAvatarOutfit(state: EconomyState): AvatarOutfit {
  const byKey = new Map(state.items.map((i) => [i.item_key, i]));
  const layers: Partial<Record<string, unknown>> = {};
  for (const [slot, key] of Object.entries(state.equipped)) layers[slot] = byKey.get(key)?.metadata;
  return outfitFromLayers(state.avatarBase ?? {}, layers);
}

/** An explorer's look from their free base and the metadata of each equipped layer, in slot order (later
 *  layers win). Also draws a friend's explorer from what the server sends (lib/friends.ts). */
export function outfitFromLayers(base: AvatarOutfit, layers: Partial<Record<string, unknown>>): AvatarOutfit {
  const out: Record<string, unknown> = { ...base };
  // Premium garment shapes must come from equipped catalogue layers, not the free base.
  if (realmOutfit(String(out.top ?? "")) || adventureOutfit(out.top)) out.top = "hoodie";
  for (const slot of AVATAR_LAYER_SLOTS) {
    const meta = layers[slot];
    if (!meta || typeof meta !== "object") continue;
    for (const [k, v] of Object.entries(meta)) {
      if (k !== "slot") out[k] = v;
    }
  }
  return out as AvatarOutfit;
}

function checkedEconomy(data: unknown) {
  const raw = data as Partial<EconomyState> | null;
  if (!raw?.wallet || !Array.isArray(raw.inventory) ||
    ![raw.wallet.xp_balance, raw.wallet.xp_spent, raw.wallet.xp_earned].every(Number.isFinite)) {
    throw new Error("Missing economy data");
  }
  return normalizeEconomyState(data);
}

export async function fetchStudentEconomy(studentId: string, fresh = false) {
  if (isDemoPreviewMode()) return fetchDemoEconomy();
  return wallets.read(studentId, async () => {
    const { data, error } = await supabase.rpc("get_student_economy_secure", { p_student_id: studentId })
      .abortSignal(AbortSignal.timeout(15000));
    if (error) throw error;
    return checkedEconomy(data);
  }, fresh);
}

export function balanceChange(before: number | null | undefined, state: EconomyState) {
  const after = state.wallet.xp_balance;
  return before == null || before === after ? "" : ` ${before} → ${after} XP`;
}

export function getExplorerRank(lifetimeXp: number): ExplorerRank {
  const safeXp = Math.max(0, Math.floor(lifetimeXp));
  const level = Math.floor(Math.sqrt(safeXp / EXPLORER_XP_LEVEL_BASE)) + 1;
  const currentLevelXp = Math.pow(level - 1, 2) * EXPLORER_XP_LEVEL_BASE;
  const nextLevelXp = Math.pow(level, 2) * EXPLORER_XP_LEVEL_BASE;
  return {
    level,
    title: getExplorerRankTitle(level),
    currentXp: safeXp,
    nextLevelXp,
    progressPercent: Math.round(((safeXp - currentLevelXp) / Math.max(1, nextLevelXp - currentLevelXp)) * 100),
  };
}

export async function fetchGlobalXp(studentId: string) {
  const { data, error } = await supabase.rpc("get_student_global_xp_secure", { p_student_id: studentId });
  if (error) throw error;

  const row = Array.isArray(data) ? data[0] : data;
  return {
    balance: Math.max(0, Number(row?.xp_balance ?? 0)),
    lifetime: Math.max(0, Number(row?.xp_earned ?? 0)),
  };
}

export async function purchaseEconomyItem(
  studentId: string,
  itemKey: string,
  fallbackItems: EconomyItem[] = [],
  forceDemo = false,
  firstBuild = false,
) {
  if (forceDemo || isDemoPreviewMode()) {
    let catalog: EconomyItem[] = [];
    try {
      catalog = await fetchEconomyCatalog();
    } catch {
      // The fallback catalogue is authoritative in isolated demo review.
    }
    const items = mergeEconomyItems(catalog, fallbackItems);
    const purchased = readDemoPurchasedKeys();
    purchased.add(itemKey);
    writeDemoPurchasedKeys(purchased);
    return buildDemoEconomyState(items);
  }
  const result = await wallets.buy(studentId, itemKey, async () => {
    // Use the quote the learner saw, even if another device has redeemed it.
    // A refused starter purchase must never retry at full price.
    const endpoint = firstBuild ? "purchase_first_build_secure" : "purchase_economy_item_secure";
    const { data, error } = await supabase.rpc(endpoint, {
      p_student_id: studentId,
      p_item_key: itemKey,
      p_purchase_key: crypto.randomUUID(),
    }).abortSignal(AbortSignal.timeout(15000));
    if (error) throw error;
    return checkedEconomy(data);
  }, () => fetchStudentEconomy(studentId, true));
  // Unlocking or upgrading can complete today's build quest.
  void claimXpRewards();
  return result;
}

export async function equipEconomyItem(
  studentId: string,
  itemKey: string,
  fallbackItems: EconomyItem[] = [],
  forceDemo = false,
) {
  if (forceDemo || isDemoPreviewMode()) {
    let catalog: EconomyItem[] = [];
    try {
      catalog = await fetchEconomyCatalog();
    } catch {
      // The fallback catalogue is authoritative in isolated demo review.
    }
    const items = mergeEconomyItems(catalog, fallbackItems);
    const slot = demoSlotFor(items.find((item) => item.item_key === itemKey));
    if (slot) {
      const purchased = readDemoPurchasedKeys();
      purchased.add(itemKey);
      writeDemoPurchasedKeys(purchased);
      const equipped = readDemoJson<Record<string, string>>(DEMO_EQUIPPED_STORAGE_KEY, {});
      equipped[slot] = itemKey;
      writeDemoJson(DEMO_EQUIPPED_STORAGE_KEY, equipped);
    }
    return buildDemoEconomyState(items);
  }
  const { data, error } = await supabase.rpc("equip_economy_item_secure", {
    p_student_id: studentId,
    p_item_key: itemKey,
  }).abortSignal(AbortSignal.timeout(15000));
  if (error) throw error;
  return wallets.confirmed(studentId, checkedEconomy(data));
}

export async function unequipEconomySlot(studentId: string, slot: string, forceDemo = false) {
  if (forceDemo || isDemoPreviewMode()) {
    const equipped = readDemoJson<Record<string, string>>(DEMO_EQUIPPED_STORAGE_KEY, {});
    delete equipped[slot];
    writeDemoJson(DEMO_EQUIPPED_STORAGE_KEY, equipped);
    return fetchDemoEconomy();
  }
  const { data, error } = await supabase.rpc("unequip_economy_slot_secure", {
    p_student_id: studentId,
    p_slot: slot,
  });
  if (error) throw error;
  return wallets.confirmed(studentId, checkedEconomy(data));
}

export async function saveAvatarBase(studentId: string, base: AvatarOutfit) {
  if (isDemoPreviewMode()) {
    writeDemoJson(DEMO_BASE_STORAGE_KEY, base);
    return fetchDemoEconomy();
  }
  const { data, error } = await supabase.rpc("set_student_avatar_base_secure", {
    p_student_id: studentId,
    p_base: base,
  });
  if (error) throw error;
  // Keep the submitted base authoritative for this save. This also prevents a
  // malformed economy response from visually reverting a successful choice.
  return { ...normalizeEconomyState(data), avatarBase: base };
}

export function economyErrorMessage(error: unknown) {
  const message = String((error as {message?: string} | null)?.message ?? error ?? "");
  if (message.startsWith("Owned but not fitted")) return message.replace("Owned but not fitted", "You own this item. Select it to fit again for free.");
  if (/first build unavailable/i.test(message)) return "That first build offer is no longer available. Check the updated price.";
  if (/purchase unconfirmed/i.test(message)) return "Waiting for a connection. We’ll check what you own before you buy again.";
  if (/not enough xp/i.test(message)) return "Keep learning to earn enough XP for this item.";
  if (/already owned/i.test(message)) return "You already own this item.";
  if (/finish a level/i.test(message)) return "Finish a level in that realm to unlock this kart.";
  if (/invalid|session|permission|authorized/i.test(message)) return "Your student session has expired. Please log in again.";
  if (/function .* does not exist|schema cache/i.test(message)) return "The Marketplace is being prepared. Please try again after the latest update.";
  return "That action could not be completed. Please try again.";
}

export const RARITY_STYLES: Record<EconomyRarity, { label: string; color: string; background: string }> = {
  common: { label: "Common", color: "#475569", background: "#f1f5f9" },
  uncommon: { label: "Uncommon", color: "#047857", background: "#d1fae5" },
  rare: { label: "Rare", color: "#0369a1", background: "#e0f2fe" },
  epic: { label: "Epic", color: "#7e22ce", background: "#f3e8ff" },
  legendary: { label: "Legendary", color: "#b45309", background: "#fef3c7" },
};
