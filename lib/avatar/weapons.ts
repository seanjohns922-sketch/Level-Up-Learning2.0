// Held gear for the explorer (avatar_hand slot): every shop weapon's kind and colours. The 3D explorer
// draws them (ExplorerShopGear); legendary pieces carry a glow and the Flame Blade burns.

export type WeaponType =
  | "sword" | "wand" | "staff" | "axe" | "bow" | "shield"
  | "hammer" | "spear" | "dagger" | "torch" | "trident" | "scythe";

export type WeaponDef = { type: WeaponType; color: string; glow?: boolean; fire?: boolean };

export const WEAPONS: Record<string, WeaponDef> = {
  patternox_codemaster_gauntlet:{type:"shield",color:"#bc7cf4",glow:true},
  datara_insightkeeper_tablet:{type:"shield",color:"#8bdcfa"},
  chanzia_master_die:{type:"wand",color:"#df83ec",glow:true},
  meazurex_timewielder_staff:{type:"staff",color:"#a78bfa",glow:true},
  numbot_equationator_calculator:{type:"shield",color:"#40a9c5"},
  geospin_starweaver_orb:{type:"wand",color:"#a78bfa",glow:true},
  wooden_sword: { type: "sword", color: "#cbd5e1" },
  knights_sword: { type: "sword", color: "#e2e8f0" },
  flame_blade: { type: "sword", color: "#fb7185", fire: true, glow: true },
  apprentice_wand: { type: "wand", color: "#a5f3fc" },
  crystal_wand: { type: "wand", color: "#c4b5fd" },
  archmage_staff: { type: "staff", color: "#a78bfa", glow: true },
  nature_staff: { type: "staff", color: "#34d399" },
  stone_axe: { type: "axe", color: "#94a3b8" },
  golden_axe: { type: "axe", color: "#fbbf24" },
  hunters_bow: { type: "bow", color: "#a16207" },
  guardian_shield: { type: "shield", color: "#38bdf8" },
  war_hammer: { type: "hammer", color: "#cbd5e1" },
  explorers_spear: { type: "spear", color: "#e2e8f0" },
  shadow_dagger: { type: "dagger", color: "#818cf8" },
  adventurers_torch: { type: "torch", color: "#f97316" },
  ocean_trident: { type: "trident", color: "#22d3ee" },
  reaper_scythe: { type: "scythe", color: "#a78bfa", glow: true },
};

export const isWeaponKey = (key: string | undefined | null): key is string => Boolean(key && key in WEAPONS);
