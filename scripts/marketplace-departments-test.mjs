import assert from 'node:assert/strict';
import fs from 'node:fs';
import {centralWorldCategory,marketplaceDepartment,marketplaceCategory,MARKETPLACE_CATEGORIES} from '../lib/marketplace-categories.ts';
import {resolveMarketplaceVisual,isMarketplaceItemListed} from '../lib/marketplace-visuals.ts';
import {WORLD_SHOP_ART} from '../lib/world3d/world-shop-art.ts';
import {CENTRAL_WORLD_CUSTOMISATION_CATALOG as catalogue,mergeCentralWorldCatalogue} from '../lib/world3d/central-world-customisation-catalog.ts';
const sample={...catalogue[0],metadata:{}};
// Every hub item shows its rendered world model. The original models use reviewed art (WORLD_SHOP_ART) that
// replaces any legacy flat image; later sets (premium homes, kits, cars, boats, trains...) carry their own render.
let reviewed=0;
for(const item of catalogue){
 assert.equal(marketplaceDepartment(item),'world');assert(centralWorldCategory(item));
 const legacy=WORLD_SHOP_ART[item.item_key];
 if(legacy)reviewed++;
 const visual=resolveMarketplaceVisual(legacy?{...item,metadata:{...item.metadata,image:'/old-flat-image.png',marketplace_visual:{type:'asset',src:'/obsolete.png',alt:'old',previewMode:'background'}}}:item);
 assert.equal(visual.previewMode,'world',item.item_key);assert(visual.src.startsWith('/marketplace/world-renders/'),item.item_key);
 if(legacy)assert.equal(visual.src,legacy.src,'Reviewed art replaces legacy art: '+item.name);
 assert(fs.existsSync('public'+visual.src),'Rendered product image exists: '+item.name);
}
assert(reviewed>=40,'the reviewed model previews are still in the catalogue');
const expectations={avatar:['avatar','outfits'],pet:['avatar','companions'],trail:['avatar','effects'],emote:['avatar','effects'],victory_effect:['avatar','effects'],nameplate:['avatar','identity'],title:['avatar','identity'],home:['world','home'],background:['world','home'],decoration:['world','decorations'],collectible:['world','decorations']};
for(const [category,[department,filter]] of Object.entries(expectations)){
 const item={...sample,category};assert.equal(marketplaceDepartment(item),department);assert.equal(marketplaceCategory(item),filter);
 assert(MARKETPLACE_CATEGORIES[department].some(c=>c.id===filter),'Every supported reward has a visible category');
}
assert.equal(marketplaceDepartment({...sample,category:'pet',metadata:{marketplaceCategory:'animals'}}),'world','Habitat is distinct from avatar companion');
const serverItem={...catalogue[0],price:1234,purchasable:false,description:'Server description',metadata:{...catalogue[0].metadata,customFlag:true}};
const state={items:[serverItem],inventory:[{item_key:serverItem.item_key}],equipped:{},wallet:{xp_balance:77}};
const merged=mergeCentralWorldCatalogue(state),item=merged.items.find(i=>i.item_key===serverItem.item_key);
assert.equal(item.price,1234);assert.equal(item.purchasable,false);assert.equal(item.description,'Server description');assert.equal(item.metadata.customFlag,true);
assert.equal(item.metadata.marketplace_visual.previewMode,'world');assert.equal(merged.wallet,state.wallet);assert.equal(merged.inventory,state.inventory);
assert.equal(resolveMarketplaceVisual({...sample,item_key:'unknown'}).type,'unavailable','Unknown artwork does not receive a generic purchasable image');
// Shop tidy (20270102114500_shop_tidy.sql): the 14 items with nowhere to appear are no longer sold or listed,
// stay active for the children who own them, and no code catalogue lists them again.
const tidy=fs.readFileSync('supabase/migrations/20270102114500_shop_tidy.sql','utf8');
const retired=['pet_circuit_owl','pet_baby_turtle','pet_scout_pup','pet_cloud_bunny','pet_pebble_kitten','pet_frost_penguin','pet_rusty_fox','pet_spark_dino','pet_ember_dragon','pet_star_unicorn','trail_energy_sparks','title_master_measurer','home_crystal_lamp','home_data_shelf'];
assert(/set purchasable = false,\s*metadata = metadata \|\| '\{"marketplaceHidden": true\}'::jsonb\s*where item_key in \(/.test(tidy)&&!/active\s*=\s*false/.test(tidy),'retired items stop selling but stay active');
for(const key of retired){
 assert(tidy.includes(`'${key}'`),key+' retired');
 assert(!catalogue.some(item=>item.item_key===key),key+' is not in a code catalogue');
 assert.equal(isMarketplaceItemListed({...sample,item_key:key,category:'pet',purchasable:false,metadata:{marketplace_status:'artwork_unavailable',marketplaceHidden:true}}),false,key+' is not listed');
}
console.log('PASS: world/avatar classification, reviewed and own model previews, 14 retired items unlisted, legacy art replacement and server pricing/ownership preservation.');
