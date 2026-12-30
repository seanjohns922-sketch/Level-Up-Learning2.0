-- Free basics: one train, one car, one boat, a BBQ, an outdoor setting, footy goals and the
-- first level of the Skate and Race Kits are free for every child, so free tracks, carports,
-- water and paint always have something to use. Upgrades and the premium versions stay paid.
--
-- An item is free when its metadata has "freeForEveryone": true (price 0). Each child gets the
-- free items in their inventory the next time their economy loads, the same way their wallet
-- row is made, so everything that checks ownership (kit levels, driving, boating, placing,
-- equipping) works unchanged. Children who paid for one of these keep it; no XP is refunded.
--
-- Rollback: put the old prices back (train_steam 400, car_hatch 300, boat_kayak 300, park_bbq
-- 200, outdoor_setting 200, sport_footy 400, kit_skate 400, kit_race 500), remove the
-- freeForEveryone key, and re-run get_student_economy_secure from
-- 20261229233827_first_build_offer.sql. Inventory rows already given stay (children keep them).

begin;

update public.economy_items
set price = 0,
    metadata = metadata || '{"freeForEveryone": true}'::jsonb
where item_key in (
  'train_steam',
  'central_world_car_hatch',
  'central_world_boat_kayak',
  'central_world_plot_1_city_park_bbq',
  'central_world_plot_1_city_outdoor_setting',
  'central_world_plot_1_sport_footy',
  'central_world_kit_skate',
  'central_world_kit_race'
);

-- As in 20261229233827_first_build_offer.sql, plus the free items.
CREATE OR REPLACE FUNCTION public.get_student_economy_secure(p_student_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  result jsonb;
begin
  perform public.assert_student_read(p_student_id);
  insert into public.student_economy_wallets(student_id)
  values (p_student_id)
  on conflict do nothing;

  insert into public.student_inventory(student_id, item_key, acquisition_type)
  select p_student_id, item.item_key, 'reward'
  from public.economy_items item
  where item.active and item.metadata->>'freeForEveryone' = 'true'
  on conflict do nothing;

  select jsonb_build_object(
    'first_build_keys', public.first_build_choices(p_student_id),
    'wallet', jsonb_build_object(
      'xp_earned', wallet.xp_earned,
      'xp_spent', wallet.xp_spent,
      'xp_balance', wallet.xp_earned - wallet.xp_spent,
      'essence', wallet.essence
    ),
    'items', coalesce((
      select jsonb_agg(to_jsonb(item) order by item.sort_order, item.name)
      from public.economy_items item
      where item.active
    ), '[]'::jsonb),
    'inventory', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', inventory.item_key,
        'acquired_at', inventory.acquired_at,
        'acquisition_type', inventory.acquisition_type
      ) order by inventory.acquired_at desc)
      from public.student_inventory inventory
      where inventory.student_id = p_student_id
    ), '[]'::jsonb),
    'equipped', coalesce((
      select jsonb_object_agg(equipped.slot, equipped.item_key)
      from public.student_equipped_items equipped
      where equipped.student_id = p_student_id
    ), '{}'::jsonb),
    'avatar_base', coalesce((
      select avatar.base
      from public.student_avatar_base avatar
      where avatar.student_id = p_student_id
    ), '{}'::jsonb)
  ) into result
  from public.student_economy_wallets wallet
  where wallet.student_id = p_student_id;

  return result;
end;
$function$;

commit;
