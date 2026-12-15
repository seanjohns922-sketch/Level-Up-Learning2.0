-- Friends live channels, part 2: let students (anon) past the receive boundary.
--
-- 20261215120000 widened "RELIQ browser realtime receive boundary", but that one policy covers anon and
-- authenticated and still names public.can_view_class. Postgres checks EXECUTE on every function in a
-- policy before running it, even a branch that is never reached, and anon may not run can_view_class
-- (20260729110000), so every student join failed and friends still showed offline.
-- Split it by role: students get the friends channels only; signed-in adults keep Live Class too.
-- Safe to run more than once.

begin;

do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages'
             and policyname = 'RELIQ browser realtime receive boundary') then
    drop policy "RELIQ browser realtime receive boundary" on realtime.messages;
    create policy "RELIQ browser realtime receive boundary"
    on realtime.messages as restrictive for select to authenticated
    using (
      public.is_friends_realtime_message(realtime.topic(), extension, false)
      or (
        extension = 'broadcast'
        and case
          when realtime.topic() ~ '^live-class-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          then public.can_view_class(substring(realtime.topic() from 12)::uuid)
          else false
        end
      )
    );

    drop policy if exists "RELIQ browser realtime receive boundary (students)" on realtime.messages;
    create policy "RELIQ browser realtime receive boundary (students)"
    on realtime.messages as restrictive for select to anon
    using (public.is_friends_realtime_message(realtime.topic(), extension, false));
  end if;
end;
$$;

commit;
