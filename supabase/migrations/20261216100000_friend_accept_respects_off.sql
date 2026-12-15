-- Friends: a waiting request can't be accepted once friends are switched off.
--
-- respond_friend_request_secure (20261126130000) accepted any pending request, so a request sent
-- before a parent or teacher turned friends off could still be accepted afterwards. Accepting now
-- needs friends on for both children, the same check send_friend_request_secure already makes.
-- Declining is still always allowed. Grants are unchanged (create or replace keeps them).
-- Data: none changed. Safe to run more than once.

create or replace function public.respond_friend_request_secure(p_student_id uuid, p_friendship_id uuid, p_accept boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  perform public.assert_student_write(p_student_id);
  if p_accept then
    update public.student_friendships f set status = 'accepted', accepted_at = now()
    where f.id = p_friendship_id and f.status = 'pending' and f.requested_by <> p_student_id
      and (f.student_low = p_student_id or f.student_high = p_student_id)
      and public.friends_allowed(f.student_low)
      and public.friends_allowed(f.student_high);
  else
    delete from public.student_friendships
    where id = p_friendship_id and status = 'pending' and (student_low = p_student_id or student_high = p_student_id);
  end if;
  return found;
end;
$$;
