-- Retire the old QR / PIN / claim-code student functions.
--
-- These came from the March 2026 prototype and 20260420090000 (account linking foundation). Production
-- never had them (see 20261126090000) and the app no longer calls any of them: students sign in through
-- the school and home login functions. Dropping them here makes the repo match production, so a database
-- built from these migrations doesn't bring back the old QR-token login. In production this changes nothing.
-- Safe to run more than once.

begin;

-- A database built from the migrations gives students.qr_token a default from generate_qr_token();
-- production doesn't. Drop that default only where it exists, so the function can go.
do $$
begin
  if exists (
    select 1 from pg_attrdef d
    join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
    where d.adrelid = 'public.students'::regclass and a.attname = 'qr_token'
      and pg_get_expr(d.adbin, d.adrelid) like '%generate_qr_token%'
  ) then
    alter table public.students alter column qr_token drop default;
  end if;
end;
$$;

drop function if exists public.claim_student_profile(text);
drop function if exists public.create_student_for_class(uuid, text, text);
drop function if exists public.generate_class_code();
drop function if exists public.generate_qr_token();
drop function if exists public.generate_student_claim_code();
drop function if exists public.lookup_student_by_qr(text);
drop function if exists public.regenerate_student_qr(uuid);
drop function if exists public.verify_student_pin(text, text);

commit;
