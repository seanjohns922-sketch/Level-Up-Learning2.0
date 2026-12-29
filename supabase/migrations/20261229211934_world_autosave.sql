-- Deploy before the new client. Keep the original routines for older clients.
create or replace function public.save_student_world_layout_secure_v2(
  p_student_id uuid, p_owner uuid, p_expected_revision integer,
  p_placements jsonb, p_ground_tiles jsonb
) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  existing public.student_world_layouts%rowtype;
  v_visit public.student_world_visits%rowtype;
begin
  perform public.assert_student_write(p_student_id);
  if p_owner is null or p_student_id is null or p_expected_revision is null then
    raise exception 'Missing world version' using errcode = '22023';
  end if;
  if p_owner <> p_student_id then
    v_visit := public.live_visit(p_owner, p_student_id);
    if v_visit.id is null or v_visit.can_build is not true
       or public.friends_allowed(p_owner,true) is not true
       or public.friends_allowed(p_student_id,true) is not true then
      raise exception 'Visit ended' using errcode = '42501';
    end if;
  end if;
  -- Same lock as visitor saves, including before the first row exists.
  perform pg_advisory_xact_lock(hashtext(p_owner::text), hashtext('world'));
  select * into existing from public.student_world_layouts where student_id=p_owner for update;
  if coalesce(existing.revision,0) <> p_expected_revision then
    -- A previous save may have succeeded even if its reply never arrived.
    if existing.placements = p_placements and existing.ground_tiles = p_ground_tiles then
      return jsonb_build_object('revision',existing.revision);
    end if;
    return jsonb_build_object('conflict',true,'revision',coalesce(existing.revision,0),
      'placements',coalesce(existing.placements,'[]'::jsonb),
      'groundTiles',coalesce(existing.ground_tiles,'[]'::jsonb));
  end if;
  if p_student_id = p_owner then
    perform public.save_student_world_layout_secure(p_student_id,p_placements,p_ground_tiles);
  else
    perform public.save_friend_world_secure(p_student_id,p_owner,p_placements,p_ground_tiles);
  end if;
  return jsonb_build_object('revision',(select revision from public.student_world_layouts where student_id=p_owner));
end;
$$;
revoke all on function public.save_student_world_layout_secure_v2(uuid,uuid,integer,jsonb,jsonb) from public;
grant execute on function public.save_student_world_layout_secure_v2(uuid,uuid,integer,jsonb,jsonb) to anon, authenticated;
