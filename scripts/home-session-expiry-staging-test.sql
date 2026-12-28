-- RELIQ Home staging smoke test. Run the entire file as one transaction
-- on level-up-staging. No external calls. Simulates the billing RPC input
-- after Stripe sync. A failure raises an exception. Roll back all fixtures.
begin;
set local search_path = public, extensions;
do $test$
declare
  parent_id uuid := gen_random_uuid();
  kid uuid;
  test_pin text := lpad(floor(random()*10000)::text, 4, '0');
  handle text;
  token text;
  before_progress jsonb;
  phase text;
  expected boolean;
  fresh_login boolean;
begin
  insert into auth.users(id,email,raw_user_meta_data,created_at,updated_at)
  values (parent_id, 'qa-' || parent_id || '@example.invalid',
          '{"role":"parent","display_name":"RELIQ QA"}', now(), now());

  foreach phase in array array['trial','grace','expired','recovered'] loop
    if phase = 'expired' then
      -- No webhook or reconciliation. Only the fixture's cutoff moves.
      update home_access_accounts set access_until = now() - interval '1 second'
      where parent_user_id = parent_id and status = 'past_due';
      if not found then raise exception 'Missing past due account'; end if;
      update student_access_entitlements
      set starts_at = now() - interval '8 days', ends_at = now() - interval '1 second'
      where student_id = kid and access_source = 'home' and status = 'active';
      if not found then raise exception 'Missing Home entitlement'; end if;
    else
      perform billing_apply_subscription(
        parent_id, 'stripe', 'cus_qa_' || parent_id, 'sub_qa_' || parent_id,
        'family', 'month',
        case phase when 'trial' then 'trialing' when 'grace' then 'past_due' else 'active' end,
        now() + case when phase = 'recovered' then interval '30 days' else interval '7 days' end,
        false, case when phase = 'trial' then now() + interval '7 days' else now() end,
        true, null, 4, null);
    end if;
    if phase = 'trial' then
      perform set_config('request.jwt.claims', json_build_object(
        'sub', parent_id, 'user_metadata', json_build_object('role','parent'))::text, true);
      kid := (create_home_student_for_parent('Sandbox','Expiry','Year 1','Year 1',test_pin)->>'studentId')::uuid;
      perform parent_set_home_realm_levels(kid,
        '{"number":"Year 1","measurement":"Year 1","space":"Year 1","statistics":"Year 1","pattern":"not-yet","chance":"not-yet"}');
      perform set_config('request.jwt.claims', '{}', true);
      select username into strict handle from students where id = kid;
      select session_token into strict token from home_student_login_lookup(handle, test_pin);
      perform set_config('request.headers', json_build_object('x-student-session',token)::text, true);
      select to_jsonb(p) into strict before_progress from student_realm_progress p
        where student_id = kid and realm_id = 'number' and is_current;
    end if;
    expected := phase <> 'expired';
    if can_access_student_read(kid) is distinct from expected
       or can_write_student(kid) is distinct from expected then
      raise exception 'Existing session mismatch during %', phase;
    end if;
    select exists(select 1 from home_student_login_lookup(handle, test_pin)
                  where session_token is not null) into fresh_login;
    if fresh_login is distinct from expected then
      raise exception 'Fresh login mismatch during %', phase;
    end if;
    if not exists(select 1 from student_realm_progress p where student_id = kid
                  and realm_id = 'number' and is_current and to_jsonb(p) = before_progress) then
      raise exception 'Learning record changed during %', phase;
    end if;
  end loop;
end;
$test$;
select 'PASS' as trial_grace_expiry_recovery;
rollback;
