import { FREE_WORLD_ADDITIONS, worldCollectionFor } from "./world-expansion";
import { SKATE_PIECES } from "./skate-kit";
import { RACE_PIECES } from "./race-kit";
import type { EconomyItem } from "@/lib/economy";

export type WorldSceneryGroup = "trees_plants" | "rocks_water" | "furniture_fun" | "animals" | "fortress" | "street" | "skate" | "race";

function starter(
  item_key: string,
  name: string,
  worldAssetKey: string,
  accent: string,
  group: WorldSceneryGroup,
  gridSize = "1x1",
  // Legacy display scale retained for saved/catalogue compatibility. The renderer
  // now uses measured bounds and world-item-presentation.ts size targets.
  worldScale = 1.25,
): EconomyItem {
  return {
    item_key,
    name,
    description: `Place a ${name.toLowerCase()} in your world.`,
    category: "decoration",
    realm_id: null,
    rarity: "common",
    price: 0,
    icon: worldAssetKey,
    accent,
    purchasable: false,
    discoverable: true,
    active: true,
    sort_order: 0,
    metadata: { marketplaceCategory: "world_basic", worldAssetKey, worldSceneryGroup: group, worldCollection: worldCollectionFor(worldAssetKey), gridSize, worldScale, tier: 1 },
  };
}

/** Marks a kit piece with the kit level that unlocks it (its kit is its scenery group). */
function kitPiece(item: EconomyItem, level: number): EconomyItem {
  return { ...item, metadata: { ...item.metadata, kitPieceLevel: level } };
}

/** The free Defence-tab pieces, and the retired castle pieces each one replaces in saved worlds. */
export const DEFENCE_STARTER_KEYS = {
  laser_fence: "central_world_starter_laser_fence",
  laser_gate: "central_world_starter_laser_gate",
  scanner: "central_world_starter_scanner_tower",
} as const;

// The free toolbox every kid has from the start — no gems, no Marketplace.
// Each entry pairs a catalogue row with a procedural mesh in
// CentralWorldEnvironment's StarterScenery(). Add an item by adding one row
// here and one case there; the editor palette is driven entirely off this list.
export const CENTRAL_WORLD_STARTER_SCENERY: EconomyItem[] = [
  // Trees & plants
  starter("central_world_starter_tree", "Tree", "tree", "#3f8f3a", "trees_plants", "2x2", 1.8),
  starter("central_world_starter_pine", "Pine Tree", "pine_tree", "#256b43", "trees_plants", "2x2", 1.8),
  starter("central_world_starter_palm", "Palm Tree", "palm_tree", "#2f9e6f", "trees_plants", "2x2", 1.85),
  starter("central_world_starter_gum", "Gum Tree", "gum_tree", "#8fae86", "trees_plants", "2x2", 1.85),
  starter("central_world_starter_shrub", "Shrub", "shrub", "#4d9b46", "trees_plants", "1x1", 1.05),
  starter("central_world_starter_hedge", "Hedge", "hedge", "#3c7a3a", "trees_plants", "1x1", 1.0),
  starter("central_world_starter_toadstool", "Toadstool", "toadstool", "#e05a52", "trees_plants", "1x1", 1.0),
  starter("central_world_starter_log", "Log", "log", "#8a5a34", "trees_plants", "2x1", 1.4),
  starter("central_world_starter_flowers", "Flower Bed", "flower_bed", "#ec4899", "trees_plants", "1x1", 1.25),

  // Rocks & water
  starter("central_world_starter_boulder", "Boulder", "boulder", "#8b95a1", "rocks_water", "2x2", 1.4),
  starter("central_world_starter_rocks", "Rock Pile", "rock_pile", "#9aa4af", "rocks_water", "1x1", 1.3),
  starter("central_world_starter_pond", "Pond", "pond", "#3aa0c8", "rocks_water", "3x2", 1.85),
  starter("central_world_starter_fountain", "Fountain", "fountain", "#38bdf8", "rocks_water", "2x2", 1.45),
  starter("central_world_starter_bridge", "Bridge", "bridge", "#a4713f", "rocks_water", "3x1", 2.2),

  // Furniture & fun
  starter("central_world_starter_lamp", "Lamp Post", "lamp_post", "#f5c451", "furniture_fun", "1x1", 1.25),
  starter("central_world_starter_bench", "Bench", "bench", "#b6763f", "furniture_fun", "2x1", 1.35),
  starter("central_world_starter_fence", "Fence", "fence", "#c69a63", "furniture_fun", "1x1", 1.0),
  starter("central_world_starter_mailbox", "Mailbox", "mailbox", "#d0463f", "furniture_fun", "1x1", 1.1),
  starter("central_world_starter_campfire", "Campfire", "campfire", "#ff7a1a", "furniture_fun", "2x2", 1.0),
  starter("central_world_starter_flag", "Flag", "flag", "#2563eb", "furniture_fun", "1x1", 1.15),
  starter("central_world_starter_umbrella", "Umbrella", "umbrella", "#f2704a", "furniture_fun", "2x2", 1.4),
  starter("central_world_starter_sign", "Sign", "signpost", "#a16207", "furniture_fun", "1x1", 1.1),
  starter("central_world_starter_balloons", "Balloons", "balloons", "#e0518a", "furniture_fun", "1x1", 1.15),

  // Aussie animals
  starter("central_world_starter_kangaroo", "Kangaroo", "kangaroo", "#b5793f", "animals", "1x1", 0.7),
  starter("central_world_starter_koala", "Koala Gum Tree", "koala", "#8a94a0", "animals", "2x2", 1.85),
  starter("central_world_starter_wombat", "Wombat", "wombat", "#7a5a3f", "animals", "1x1", 1.1),
  starter("central_world_starter_emu", "Emu", "emu", "#6b5f52", "animals", "1x1", 1.35),
  starter("central_world_starter_kookaburra", "Kookaburra Gum Tree", "kookaburra", "#9c8161", "animals", "2x2", 1.85),
  starter("central_world_starter_echidna", "Echidna", "echidna", "#5c4a35", "animals", "1x1", 1.0),
  starter("central_world_starter_cockatoo", "Cockatoo", "cockatoo", "#e6ebef", "animals", "1x1", 1.0),

  // Protect the Tower: Level 1 of these three is free (they replaced the castle pieces); upgrades cost XP.
  starter(DEFENCE_STARTER_KEYS.laser_fence, "Laser Fence", "defence_laser_fence", "#ff3b4e", "fortress", "1x1", 1.0),
  starter(DEFENCE_STARTER_KEYS.laser_gate, "Laser Gate", "defence_laser_gate", "#3fe6ff", "fortress", "3x1", 1.0),
  starter(DEFENCE_STARTER_KEYS.scanner, "Scanner Tower", "defence_scanner", "#3fe6ff", "fortress", "2x2", 1.0),
  starter("central_world_starter_torch", "Torch", "torch", "#f59e0b", "furniture_fun", "1x1", 1.15),
  // Where a car parks and the explorer gets in (Roads & Cars). Free, like a driveway.
  starter("central_world_starter_carport", "Carport", "carport", "#2c3440", "furniture_fun", "3x2", 1.0),
  starter("central_world_starter_chest", "Treasure Chest", "chest", "#b8863f", "furniture_fun", "1x1", 1.2),
  starter("central_world_starter_well", "Well", "well", "#9a8d7c", "furniture_fun", "2x2", 1.15),
  // Garden, wildlife and outdoor living additions. Existing item keys stay stable.
  starter("central_world_starter_birch_tree", "Silver Birch", "birch_tree", "#bec6a8", "trees_plants", "2x2", 1.3),
  starter("central_world_starter_autumn_tree", "Autumn Tree", "autumn_tree", "#ba7839", "trees_plants", "2x2", 1.3),
  starter("central_world_starter_lavender", "Lavender Planter", "lavender", "#9580ad", "trees_plants", "1x1", 1),
  starter("central_world_starter_sunflower", "Sunflower Planter", "sunflower", "#d3ae45", "trees_plants", "1x1", 1),
  starter("central_world_starter_vegetable_bed", "Veggie Patch", "vegetable_bed", "#688049", "trees_plants", "2x1", 1.3),
  starter("central_world_starter_lily_pond", "Lily Pond", "lily_pond", "#689692", "rocks_water", "2x2", 1.4),
  starter("central_world_starter_birdbath", "Stone Birdbath", "birdbath", "#989c89", "rocks_water", "1x1", 1.3),
  starter("central_world_starter_stepping_stones", "Stepping Stones", "stepping_stones", "#9ca08e", "rocks_water", "1x1", 1),
  starter("central_world_starter_mossy_boulder", "Mossy Rocks", "mossy_boulder", "#737e53", "rocks_water", "1x1", 1),
  starter("central_world_starter_picnic_table", "Picnic Table", "picnic_table", "#986f48", "furniture_fun", "2x2", 1.4),
  starter("central_world_starter_garden_arch", "Garden Arbour", "garden_arch", "#758955", "furniture_fun", "2x2", 1.4),
  starter("central_world_starter_gazebo", "Timber Gazebo", "gazebo", "#738980", "furniture_fun", "2x2", 1.5),
  starter("central_world_starter_market_stall", "Market Stall", "market_stall", "#c49e5e", "furniture_fun", "2x2", 1.5),
  starter("central_world_starter_swing", "Garden Swing", "swing", "#b08b58", "furniture_fun", "2x2", 1.4),
  starter("central_world_starter_birdhouse", "Birdhouse", "birdhouse", "#a78256", "furniture_fun", "1x1", 1.2),
  starter("central_world_starter_fire_pit", "Campfire Pit", "fire_pit", "#c28649", "furniture_fun", "1x1", 1.2),
  starter("central_world_starter_campsite", "Explorer Tent", "campsite", "#b19769", "furniture_fun", "2x2", 1.4),
  starter("central_world_starter_rabbit", "Rabbit", "rabbit", "#b4a28c", "animals", "1x1", 1.1),
  starter("central_world_starter_duck", "Duck", "duck", "#60836a", "animals", "1x1", 1.1),
  starter("central_world_starter_platypus", "Platypus", "platypus", "#826849", "animals", "1x1", 1.1),
  starter("central_world_starter_blue_heeler", "Blue Heeler", "blue_heeler", "#819195", "animals", "1x1", 1.15),
  starter("central_world_starter_bilby", "Bilby", "bilby", "#ac9c89", "animals", "1x1", 1),
  starter("central_world_starter_stone_wall", "Garden Stone Wall", "stone_wall", "#929581", "furniture_fun", "1x1", 1),
  starter("central_world_starter_wood_gate", "Timber Gate", "wood_gate", "#94704b", "furniture_fun", "1x1", 1),
  ...FREE_WORLD_ADDITIONS.map(item => starter("central_world_starter_"+item.key,item.name,item.key,"#899b72",item.group,item.grid)),
  // Street pieces: Level 1 is free; upgrades cost XP (models in premium-items/StreetItems.tsx).
  starter("central_world_starter_street_traffic_lights", "Traffic Lights", "street_traffic_lights", "#36e07a", "street", "1x1", 1),
  starter("central_world_starter_street_zebra_crossing", "Zebra Crossing", "street_zebra_crossing", "#f7f7f7", "street", "3x2", 1),
  starter("central_world_starter_street_wheelie_bins", "Wheelie Bins", "street_wheelie_bins", "#d8282b", "street", "2x1", 1),
  starter("central_world_starter_street_bike_rack", "Bike Rack", "street_bike_rack", "#4c8dff", "street", "2x1", 1),
  starter("central_world_starter_street_hills_hoist", "Hills Hoist", "street_hills_hoist", "#9aa4af", "street", "2x2", 1),
  starter("central_world_starter_street_water_tank", "Water Tank", "street_water_tank", "#6f8f6a", "street", "2x2", 1),
  starter("central_world_starter_street_shade_sail", "Shade Sail", "street_shade_sail", "#ff7a1a", "street", "3x3", 1),
  starter("central_world_starter_street_driveway_hoop", "Driveway Hoop", "street_driveway_hoop", "#ff7a1a", "street", "1x2", 1),
  starter("central_world_starter_street_street_tree", "Street Tree", "street_street_tree", "#6f9e45", "street", "1x1", 1),
  // Build kit pieces: free to place once the learner's kit level reaches the piece's level.
  ...SKATE_PIECES.map(piece => kitPiece(starter("central_world_starter_"+piece.assetKey, piece.name, piece.assetKey, "#ff4fd8", "skate", piece.gridSize), piece.level)),
  ...RACE_PIECES.map(piece => kitPiece(starter("central_world_starter_"+piece.assetKey, piece.name, piece.assetKey, "#3fd0ff", "race", piece.gridSize), piece.level)),
];
