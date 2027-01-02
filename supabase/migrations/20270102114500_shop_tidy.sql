-- Shop tidy (2 Jan 2027). Catalogue rows only: no functions, inventories, wallets or XP change.
--
-- 1. Stop selling the 14 pets, trail, title and home items that have nowhere to appear in the game.
--    They stay active, so children who own one keep it; purchasable = false makes
--    purchase_economy_item_secure refuse them, and marketplaceHidden keeps them out of the
--    Marketplace listing (isMarketplaceItemListed in lib/marketplace-visuals.ts).
-- 2. Every upgrade level costs more than the level before. Each chain whose Level 2 upgrade cost
--    the same as, or less than, its unlock now costs the unlock + 50 XP. Levels 3 and 4 were already
--    dearer. The code catalogue (lib/world3d/premium-homes.ts) shows the same prices on the in-world
--    Upgrade buttons. Children who bought an upgrade keep it; no XP is refunded.
--
-- Safe to run more than once: it only sets fixed values.
-- Rollback: set purchasable = true and remove marketplaceHidden for the 14 items (metadata - 'marketplaceHidden');
-- set each upgrade below back to its old_price.

begin;

update public.economy_items
set purchasable = false,
    metadata = metadata || '{"marketplaceHidden": true}'::jsonb
where item_key in (
  'pet_circuit_owl',
  'pet_baby_turtle',
  'pet_scout_pup',
  'pet_cloud_bunny',
  'pet_pebble_kitten',
  'pet_frost_penguin',
  'pet_rusty_fox',
  'pet_spark_dino',
  'pet_ember_dragon',
  'pet_star_unicorn',
  'trail_energy_sparks',
  'title_master_measurer',
  'home_crystal_lamp',
  'home_data_shelf'
);

update public.economy_items item
set price = change.new_price
from (values
  ('central_world_home_upgrade_cottage_2', 300, 350),
  ('central_world_home_upgrade_modern_2', 400, 550),
  ('central_world_home_upgrade_treehouse_2', 450, 650),
  ('central_world_home_upgrade_apartment_2', 600, 850),
  ('central_world_set_upgrade_fair_2', 700, 950),
  ('central_world_set_upgrade_trampoline_2', 250, 300),
  ('central_world_set_upgrade_basketball_2', 300, 350),
  ('central_world_defence_upgrade_trip_wire_2', 250, 300),
  ('central_world_defence_upgrade_drone_pad_2', 450, 550),
  ('central_world_defence_upgrade_guard_dog_2', 400, 450),
  ('central_world_defence_upgrade_patrol_drone_2', 400, 500),
  ('central_world_defence_upgrade_sentry_bot_2', 350, 400),
  ('central_world_defence_upgrade_tower_shield_2', 600, 850),
  ('central_world_city_upgrade_playground_2', 350, 400),
  ('central_world_city_upgrade_cricket_nets_2', 350, 400),
  ('central_world_city_upgrade_cubby_house_2', 200, 250),
  ('central_world_city_upgrade_bus_stop_2', 350, 400),
  ('central_world_city_upgrade_food_truck_2', 350, 400),
  ('central_world_city_upgrade_vending_kiosk_2', 200, 250),
  ('central_world_main_upgrade_corner_shop_2', 400, 450),
  ('central_world_main_upgrade_cafe_2', 400, 450),
  ('central_world_main_upgrade_library_2', 400, 450),
  ('central_world_main_upgrade_town_hall_2', 500, 550),
  ('central_world_main_upgrade_school_2', 500, 550),
  ('central_world_main_upgrade_fire_station_2', 500, 550),
  ('central_world_sports_upgrade_tennis_2', 400, 450),
  ('central_world_sports_upgrade_soccer_2', 400, 450),
  ('central_world_sports_upgrade_netball_2', 400, 450),
  ('central_world_water_upgrade_swimming_lake_2', 600, 650),
  ('central_world_city_upgrade_servo_2', 400, 450),
  ('central_world_city_upgrade_car_wash_2', 350, 400),
  ('central_world_city_upgrade_pizza_shop_2', 400, 450),
  ('central_world_city_upgrade_supermarket_2', 400, 450),
  ('central_world_city_upgrade_police_station_2', 500, 550),
  ('central_world_city_upgrade_hospital_2', 500, 550),
  ('central_world_city_upgrade_vet_pet_shop_2', 400, 450),
  ('central_world_city_upgrade_dog_park_2', 350, 400),
  ('central_world_play_upgrade_mini_golf_2', 800, 1050),
  ('central_world_play_upgrade_water_park_2', 800, 1050),
  ('central_world_play_upgrade_roller_coaster_2', 800, 1050),
  ('central_world_play_upgrade_airport_2', 800, 1050),
  ('central_world_play_upgrade_bmx_track_2', 800, 1050),
  ('central_world_play_upgrade_bowling_2', 400, 550)
) as change(item_key, old_price, new_price)
where item.item_key = change.item_key;

commit;
