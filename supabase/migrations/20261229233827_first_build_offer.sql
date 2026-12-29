-- A single Marketplace debit per learner. No change to lesson awards or base prices.
-- Keep quotes separate from base prices so clients without support for this
-- purchase endpoint never display a price they cannot submit.
create or replace function public.first_build_choices(p_student_id uuid)
returns text[] language sql stable security invoker set search_path = public as $$
  select array(
    select i.item_key
    from public.economy_items i
    where i.item_key in ('central_world_plot_1_city_cubby_house',
                         'central_world_plot_3_bunny_garden',
                         'central_world_plot_1_play_trampoline')
      and i.active and i.purchasable and i.price > 40
      and i.metadata->>'requiresFinishedLevelIn' is null
      and exists (select 1 from public.student_economy_transactions t
        where t.student_id = p_student_id and t.source_type = 'lesson_completion'
          and t.transaction_type = 'earn' and t.xp_delta > 0)
      and not exists (select 1 from public.student_economy_transactions t
        where t.student_id = p_student_id and t.source_type = 'marketplace'
          and t.source_key = 'first-build-v1')
      and not exists (select 1 from public.student_inventory inv
        where inv.student_id = p_student_id and inv.item_key = i.item_key)
    order by i.item_key
  );
$$;
revoke all on function public.first_build_choices(uuid) from public, anon, authenticated;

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
$function$
;

-- A stale 40 XP quote must never fall back to charging the normal price.
create or replace function public.purchase_first_build_secure(
  p_student_id uuid, p_item_key text, p_purchase_key uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  wallet public.student_economy_wallets%rowtype;
  cost constant integer := 40;
begin
  perform public.assert_student_write(p_student_id);
  if p_item_key is null or p_purchase_key is null then
    raise exception 'Missing purchase details';
  end if;
  select * into wallet from public.student_economy_wallets
    where student_id = p_student_id for update;
  if not found then raise exception 'Not enough XP'; end if;

  -- A lost acknowledgement can be retried without charging again.
  if exists (select 1 from public.student_economy_transactions t
    where t.student_id = p_student_id and t.source_type = 'marketplace'
      and t.source_key = 'first-build-v1' and t.item_key = p_item_key
      and t.metadata->>'purchase_key' = p_purchase_key::text) then
    return public.get_student_economy_secure(p_student_id);
  end if;
  if not (p_item_key = any(public.first_build_choices(p_student_id))) then
    raise exception 'First build unavailable';
  end if;
  if wallet.xp_earned - wallet.xp_spent < cost then raise exception 'Not enough XP'; end if;
  -- The existing unique (student_id, source_type, source_key) constraint
  -- also guards competing purchases on different devices.
  insert into public.student_economy_transactions
    (student_id, transaction_type, xp_delta, source_type, source_key, item_key, metadata)
    values (p_student_id, 'purchase', -cost, 'marketplace', 'first-build-v1',
      p_item_key, jsonb_build_object('purchase_key', p_purchase_key));
  insert into public.student_inventory(student_id, item_key, acquisition_type)
    values (p_student_id, p_item_key, 'purchase');
  update public.student_economy_wallets set xp_spent = xp_spent + cost, updated_at = now()
    where student_id = p_student_id;
  return public.get_student_economy_secure(p_student_id);
end;
$$;
revoke all on function public.purchase_first_build_secure(uuid,text,uuid) from public;
grant execute on function public.purchase_first_build_secure(uuid,text,uuid) to anon, authenticated;
