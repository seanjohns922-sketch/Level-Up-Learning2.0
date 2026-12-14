import type { EconomyItem } from "./economy";
export type MarketplaceDepartment = "world" | "avatar";
export type WorldShopCategory = "buildings" | "animals" | "pools_play" | "special" | "trains" | "kits" | "defence" | "city_life" | "main_street" | "sports" | "water" | "cars" | "play_places";
export function centralWorldCategory(item: EconomyItem): WorldShopCategory | null {
 const value=item.metadata.marketplaceCategory;
 return value==="buildings"||value==="animals"||value==="pools_play"||value==="special"||value==="trains"||value==="kits"||value==="defence"||value==="city_life"||value==="main_street"||value==="sports"||value==="water"||value==="cars"||value==="play_places"?value:null;
}
export function marketplaceDepartment(item: EconomyItem): MarketplaceDepartment {
 if(centralWorldCategory(item))return "world";
 return ["avatar","pet","trail","emote","nameplate","title","victory_effect"].includes(item.category)?"avatar":"world";
}
export function marketplaceCategory(item: EconomyItem): string {
 const world=centralWorldCategory(item);if(world)return world;
 if(item.category==="avatar")return "outfits";
 if(item.category==="pet")return "companions";
 if(["trail","emote","victory_effect"].includes(item.category))return "effects";
 if(["nameplate","title"].includes(item.category))return "identity";
 if(["home","background"].includes(item.category))return "home";
 return "decorations";
}
export const MARKETPLACE_CATEGORIES = {
 world: [{id:"all",label:"All world items"},{id:"trains",label:"Trains"},{id:"buildings",label:"Buildings"},{id:"animals",label:"Animals"},{id:"play_places",label:"Play places"},{id:"pools_play",label:"Pools & play"},{id:"kits",label:"Build kits"},{id:"main_street",label:"Main Street"},{id:"city_life",label:"City Life"},{id:"sports",label:"Sports"},{id:"water",label:"Swimming & boats"},{id:"cars",label:"Cars"},{id:"defence",label:"Protect the Tower"},{id:"special",label:"Landmarks"},{id:"home",label:"My home"},{id:"decorations",label:"Decorations"}],
 avatar: [{id:"all",label:"All avatar items"},{id:"outfits",label:"Outfits & accessories"},{id:"companions",label:"Companions"},{id:"effects",label:"Effects & emotes"},{id:"identity",label:"Titles & nameplates"}],
} as const;
/** The world shop tab's name for an item (e.g. "City Life"), or null for avatar items. */
export function worldCategoryLabel(item: EconomyItem): string | null {
 const id=centralWorldCategory(item);
 return id?MARKETPLACE_CATEGORIES.world.find(category=>category.id===id)?.label??null:null;
}
/** What an owned world item does once bought. Most are placed with Build. Cars, boats, build kits and the
 * Tower Shield have no model to place: they're driven, sailed, built with or already standing. */
export type OwnedWorldUse = { kind: "place" } | { kind: "go"; label: string; hint: string };
export function ownedWorldUse(item: EconomyItem): OwnedWorldUse | null {
 const category=centralWorldCategory(item);
 if(!category)return null;
 if(category==="cars")return {kind:"go",label:"Drive it",hint:"It's parked at the carport by your treehouse. Walk up to it and press Drive."};
 if(item.metadata.boatStyle)return {kind:"go",label:"Sail it",hint:"Walk to the water and press Boat to sail it."};
 if(category==="kits")return {kind:"go",label:"Build with it",hint:"Press Build in your world. The kit's pieces are in your build bar."};
 if(!item.metadata.worldAssetKey||item.metadata.premiumFixed===true)return {kind:"go",label:"See it in your world",hint:"It's already in your world, so there's nothing to place."};
 return {kind:"place"};
}
export const isPlaceableWorldItem=(item:EconomyItem)=>ownedWorldUse(item)?.kind==="place";
