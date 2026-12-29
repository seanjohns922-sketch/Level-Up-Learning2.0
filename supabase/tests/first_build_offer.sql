-- Isolated staging smoke test. Roll back the temporary learner and all purchases.
begin;
set local search_path=public,extensions;

do $qa$
declare
  kid uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); k uuid:=gen_random_uuid();
  tok text:=encode(gen_random_bytes(32),'hex'); second_tok text:=encode(gen_random_bytes(32),'hex');
  choices text[]:=array['central_world_plot_1_city_cubby_house','central_world_plot_3_bunny_garden','central_world_plot_1_play_trampoline'];
  prices integer[]:=array[200,220,250]; i integer; j integer; r jsonb; a jsonb;
begin
  insert into students(id,display_name) values(kid,'QA first build'),(other_id,'QA other');
  insert into student_access_sessions(student_id,token_hash,expires_at)
    values(kid,encode(digest(tok,'sha256'),'hex'),now()+interval '1 hour'),
          (kid,encode(digest(second_tok,'sha256'),'hex'),now()+interval '1 hour');
  for i in 1..3 loop
    insert into economy_items(item_key,name,description,category,rarity,price,icon,active,purchasable,metadata)
      values(choices[i],choices[i],'QA','decoration','common',prices[i],'home',true,true,'{}') on conflict do nothing;
  end loop;
  perform set_config('request.headers',json_build_object('x-student-session',tok)::text,true);
  set local role anon;
  r:=get_student_economy_secure(kid);
  if r->'first_build_keys' is distinct from '[]'::jsonb then raise exception 'premature';end if;
  begin perform purchase_first_build_secure(kid,choices[1],k);raise exception 'premature purchase';exception when others then if sqlerrm <> 'First build unavailable' then raise;end if;end;
  reset role;
  insert into student_realm_progress(student_id,realm_id,program_key,school_year_level,working_level,status,is_current,placement_complete,assigned_week)
    values(kid,'number','number','3','3','ASSIGNED_PROGRAM',true,true,1);
  set local role anon;
  perform complete_realm_lesson(kid,null,'number','number','3','3',1,1,'QA',gen_random_uuid(),'{"questionsAnswered":5,"correctAnswers":4}'::jsonb,40);
  r:=get_student_economy_secure(kid);
  if jsonb_array_length(r->'first_build_keys') is distinct from 3 or (r->'wallet'->>'xp_balance')::int is distinct from 40 then raise exception 'offer missing %',r->'first_build_keys';end if;
  begin perform purchase_first_build_secure(other_id,choices[1],k);raise exception 'wrong learner';exception when insufficient_privilege then null;end;
  begin perform purchase_first_build_secure(kid,'central_world_boat_kayak',k);raise exception 'outside list';exception when others then if sqlerrm <> 'First build unavailable' then raise;end if;end;
  reset role;
  update student_economy_wallets set xp_spent=1 where student_id=kid;
  set local role anon;
  begin perform purchase_first_build_secure(kid,choices[1],k);raise exception 'overspend';exception when others then if sqlerrm <> 'Not enough XP' then raise;end if;end;
  reset role;
  update student_economy_wallets set xp_spent=0 where student_id=kid;
  for i in 1..3 loop
    begin
      set local role anon;
      perform set_config('request.headers',json_build_object('x-student-session',second_tok)::text,true);
      r:=purchase_first_build_secure(kid,choices[i],k);
      if r->'first_build_keys' is distinct from '[]'::jsonb or (r->'wallet'->>'xp_balance')::int is distinct from 0 then raise exception 'wrong debit or choices'; end if;
      a:=jsonb_build_array(jsonb_build_object('itemId',choices[i],'gridX',4,'gridZ',3,'rotation',0));
      perform save_student_world_layout_secure_v2(kid,kid,0,a,'[]'::jsonb);
      perform set_config('request.headers',json_build_object('x-student-session',tok)::text,true);
      r:=purchase_first_build_secure(kid,choices[i],k);
      if get_student_world_layout_secure(kid)->'placements' is distinct from a or jsonb_array_length(r->'inventory')<>1 or r->'inventory'->0->>'item_key' is distinct from choices[i] then raise exception 'reopen'; end if;
      reset role;
      update student_economy_wallets set xp_earned=1040 where student_id=kid;
      set local role anon;
      j:=i%3+1;
      begin perform purchase_first_build_secure(kid,choices[j],gen_random_uuid());raise exception 'stale offer';exception when others then if sqlerrm <> 'First build unavailable' then raise;end if;end;
      r:=purchase_economy_item_secure(kid,choices[j],gen_random_uuid());
      if (r->'wallet'->>'xp_balance')::int is distinct from 1000-prices[j] then raise exception 'regular purchase';end if;
      raise exception 'revert sample' using errcode='ZX001';
    exception when sqlstate 'ZX001' then null; end;
  end loop;
end $qa$;
select 'PASS' as result;
rollback;
