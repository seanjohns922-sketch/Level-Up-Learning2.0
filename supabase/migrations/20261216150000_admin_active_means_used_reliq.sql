-- Platform admin: "active" means a student used RELIQ, not only that they finished a lesson.
--
-- Until now every admin activity number (Active today / this week on the admin home, the schools
-- table's Active this week and Last active, home learners active this week, and the people search
-- "Active in 7 days" filter) counted only finished lessons, weekly quizzes and tests. Classes that
-- signed in, played in the hub or battled but didn't finish a lesson showed as 0 active.
--
-- New internal helper platform_admin_student_activity() lists every moment a student was seen:
-- signing in and using a sign-in session (student_access_sessions, refreshed every 5 minutes of use,
-- history back to July 2026), time in the app (student_usage_sessions, from 16 Dec 2026), the hub
-- (student_hub_presence), battles, and finished lessons, quizzes and tests. The reports below now
-- count a student as active if any of these happened. Finished-work counts are kept and the admin
-- home and engagement snapshots gain learners7d (students who finished work in the last 7 days);
-- the engagement lessonsPerActive is now lessons per student who finished work.
-- The "No recent learning activity" school alert still means finished work.
--
-- Note: a sign-in session only stores its first and latest use, so "last week" comparisons for
-- dates before 16 Dec 2026 can read slightly low; from 16 Dec usage sessions give full history.
--
-- Functions replaced (bodies otherwise unchanged from their latest versions):
--   get_platform_admin_operations_snapshot, get_platform_admin_engagement_snapshot,
--   get_platform_admin_school_summaries_pa2, get_platform_admin_home_users,
--   search_platform_admin_users (from 20261216120000).
-- Grants: unchanged on the replaced functions (platform owner only). The new helper is granted to
--   no one; only the security-definer report functions call it.
-- Data: none changed. Safe to run more than once.
-- Rollback: re-run the five functions from their previous migrations and drop
--   public.platform_admin_student_activity().

begin;

create or replace function public.platform_admin_student_activity()
returns table (student_id uuid, occurred_at timestamptz, kind text)
language sql
stable
security definer
set search_path = public
as $$
  select session.student_id, session.created_at, 'sign_in'::text from public.student_access_sessions session
  union all
  select session.student_id, session.last_used_at, 'in_app' from public.student_access_sessions session
  where session.last_used_at > session.created_at
  union all
  select usage.student_id, usage.last_seen_at, 'in_app' from public.student_usage_sessions usage
  union all
  select presence.student_id, presence.seen_at, 'hub' from public.student_hub_presence presence
  union all
  select battle.challenger_id, battle.created_at, 'battle' from public.student_battles battle
  union all
  select player.student_id, battle.finished_at, 'battle'
  from public.student_battles battle
  cross join lateral (values (battle.challenger_id), (battle.opponent_id)) player(student_id)
  where battle.finished_at is not null and battle.status = 'finished'
  union all
  select attempt.student_id, attempt.completed_at, 'lesson' from public.student_lesson_attempts attempt
  where attempt.completed = true and attempt.completed_at is not null
  union all
  select attempt.student_id, attempt.completed_at, 'quiz' from public.student_weekly_quiz_attempts attempt
  where attempt.completed_at is not null
  union all
  select assessment.student_id, assessment.completed_at, 'assessment' from public.student_realm_assessments assessment
  where assessment.completed_at is not null
$$;

comment on function public.platform_admin_student_activity() is
  'Internal to platform-admin reports: every moment a student was seen using RELIQ (sign-in, time in the app, hub, battles) plus finished lessons, quizzes and tests. kind in (lesson, quiz, assessment) = finished work.';

revoke all on function public.platform_admin_student_activity() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_platform_admin_operations_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb;
begin
  if not public.is_platform_owner() then
    raise exception 'Platform owner access required' using errcode = '42501';
  end if;

  with boundaries as (
    select
      date_trunc('day', now() at time zone 'Australia/Melbourne') at time zone 'Australia/Melbourne' as today_start,
      (date_trunc('day', now() at time zone 'Australia/Melbourne') + interval '1 day') at time zone 'Australia/Melbourne' as tomorrow_start
  ),
  current_licence as (
    select distinct on (licence.school_id) licence.*
    from public.school_licence_entitlements licence
    join public.academic_years year on year.id = licence.academic_year_id
    order by licence.school_id,
      (year.calendar_year = extract(year from (now() at time zone 'Australia/Melbourne'))::integer) desc,
      year.calendar_year desc
  ),
  school_students as (
    select entitlement.school_id, entitlement.student_id
    from public.student_access_entitlements entitlement
    join current_licence licence
      on licence.school_id = entitlement.school_id
     and licence.academic_year_id = entitlement.academic_year_id
    join public.students student on student.id = entitlement.student_id
    where entitlement.access_source = 'school'
      and entitlement.status = 'active'
      and entitlement.starts_at <= now()
      and (entitlement.ends_at is null or entitlement.ends_at >= now())
      and student.archived_at is null
    group by entitlement.school_id, entitlement.student_id
  ),
  home_students as (
    select distinct entitlement.student_id
    from public.student_access_entitlements entitlement
    join public.students student on student.id = entitlement.student_id
    where entitlement.access_source = 'home'
      and entitlement.status = 'active'
      and entitlement.starts_at <= now()
      and (entitlement.ends_at is null or entitlement.ends_at >= now())
      and student.archived_at is null
  ),
  segments as (
    select student.id,
      exists (select 1 from school_students school where school.student_id = student.id) as school_access,
      exists (select 1 from home_students home where home.student_id = student.id) as home_access,
      exists (select 1 from public.parent_student_links link where link.student_id = student.id and link.status = 'active') as parent_linked
    from public.students student
  ),
  meaningful_activity as (
    select attempt.student_id, attempt.completed_at, 'lesson'::text as event_type
    from public.student_lesson_attempts attempt where attempt.completed = true
    union all
    select attempt.student_id, attempt.completed_at, 'quiz'::text
    from public.student_weekly_quiz_attempts attempt
    union all
    select attempt.student_id, attempt.completed_at, 'assessment'::text
    from public.student_realm_assessments attempt
  ),
  seen_activity as (
    select activity.student_id, activity.occurred_at as completed_at, activity.kind as event_type
    from public.platform_admin_student_activity() activity
  ),
  activity as (
    select
      count(distinct event.student_id) filter (where event.completed_at >= boundary.today_start and event.completed_at < boundary.tomorrow_start)::integer as active_today,
      count(distinct event.student_id) filter (where event.completed_at >= boundary.today_start - interval '6 days' and event.completed_at < boundary.tomorrow_start)::integer as active_7d,
      count(distinct event.student_id) filter (where event.completed_at >= boundary.today_start - interval '29 days' and event.completed_at < boundary.tomorrow_start)::integer as active_30d,
      count(distinct event.student_id) filter (where event.completed_at >= boundary.today_start - interval '13 days' and event.completed_at < boundary.today_start - interval '6 days')::integer as previous_7d,
      count(distinct event.student_id) filter (where event.completed_at >= boundary.today_start - interval '59 days' and event.completed_at < boundary.today_start - interval '29 days')::integer as previous_30d,
      count(*) filter (where event.event_type = 'lesson' and event.completed_at >= boundary.today_start - interval '6 days' and event.completed_at < boundary.tomorrow_start)::integer as lessons_7d,
      count(*) filter (where event.event_type = 'lesson' and event.completed_at >= boundary.today_start and event.completed_at < boundary.tomorrow_start)::integer as lessons_today,
      count(*) filter (where event.event_type = 'quiz' and event.completed_at >= boundary.today_start - interval '6 days' and event.completed_at < boundary.tomorrow_start)::integer as quizzes_7d,
      count(*) filter (where event.event_type = 'assessment' and event.completed_at >= boundary.today_start - interval '29 days' and event.completed_at < boundary.tomorrow_start)::integer as assessments_30d,
      count(distinct event.student_id) filter (where event.event_type in ('lesson', 'quiz', 'assessment') and event.completed_at >= boundary.today_start - interval '6 days' and event.completed_at < boundary.tomorrow_start)::integer as learners_7d
    from seen_activity event cross join boundaries boundary
  ),
  school_rollup as (
    select school.id, school.name, school.status as operational_status,
      coalesce(licence.status, school.status) as access_status,
      licence.seat_limit, licence.end_date,
      count(distinct students.student_id)::integer as students,
      count(distinct membership.user_id) filter (where membership.status = 'active')::integer as educators,
      count(distinct membership.user_id) filter (where membership.status = 'active' and membership.role in ('school_admin', 'principal'))::integer as admins,
      count(distinct link.student_id) filter (where link.status = 'active')::integer as parent_linked,
      count(distinct home.student_id)::integer as home_activated,
      count(distinct students.student_id) filter (
        where link.status = 'active' and home.student_id is null
      )::integer as parent_linked_no_home,
      max(event.completed_at) as last_activity
    from public.schools school
    left join current_licence licence on licence.school_id = school.id
    left join school_students students on students.school_id = school.id
    left join public.school_memberships membership on membership.school_id = school.id
    left join public.parent_student_links link on link.student_id = students.student_id
    left join home_students home on home.student_id = students.student_id
    left join meaningful_activity event on event.student_id = students.student_id
    group by school.id, school.name, school.status, licence.status, licence.seat_limit, licence.end_date
  ),
  attention as (
    select school.id, school.name, signal.severity, signal.category, signal.detail
    from school_rollup school
    cross join lateral (
      values
        ('critical'::text, 'No administrators'::text, 'No active school administrator is assigned.'::text, school.admins = 0),
        ('attention', 'Seat capacity', concat(round(100.0 * school.students / nullif(school.seat_limit, 0), 1), '% of seats are in use.'), school.seat_limit > 0 and 100.0 * school.students / school.seat_limit > 90),
        ('attention', 'No recent learning activity', 'No canonical lesson, quiz or assessment activity in 14 days.', school.students > 0 and (school.last_activity is null or school.last_activity < now() - interval '14 days')),
        ('attention', 'Trial ending', concat('Trial ends ', school.end_date, '.'), school.access_status = 'trial' and school.end_date between (now() at time zone 'Australia/Melbourne')::date and (now() at time zone 'Australia/Melbourne')::date + 30),
        ('information', 'Low parent link rate', concat(round(100.0 * school.parent_linked / nullif(school.students, 0), 1), '% linked.'), school.students >= 5 and 100.0 * school.parent_linked / nullif(school.students, 0) < 20),
        ('positive', 'Parent linked, home not activated', concat(school.parent_linked_no_home, ' linked students can activate home access.'), school.parent_linked_no_home > 0)
    ) signal(severity, category, detail, applies)
    where school.operational_status <> 'archived' and signal.applies
  ),
  changes as (
    select audit.created_at, audit.action as title, audit.entity_type as source, audit.entity_id, audit.reason
    from public.platform_admin_audit_log audit
    union all
    select link.linked_at, 'parent_student_linked', 'parent_link', link.id::text, null::text
    from public.parent_student_links link where link.status = 'active'
    union all
    select entitlement.created_at, 'home_access_activated', 'home_entitlement', entitlement.id::text, null::text
    from public.student_access_entitlements entitlement
    where entitlement.access_source = 'home' and entitlement.status = 'active'
  )
  select jsonb_build_object(
    'generatedAt', now(), 'timezone', 'Australia/Melbourne',
    'scale', jsonb_build_object(
      'schools', (select count(*) from school_rollup where operational_status <> 'archived'),
      'students', (select count(*) from segments),
      'educators', (select count(distinct membership.user_id) from public.school_memberships membership where membership.status = 'active'),
      'parents', (select count(distinct link.parent_user_id) from public.parent_student_links link where link.status = 'active'),
      'schoolSeats', (select coalesce(sum(seat_limit), 0) from school_rollup where operational_status <> 'archived'),
      'seatsUsed', (select coalesce(sum(students), 0) from school_rollup where operational_status <> 'archived')
    ),
    'userMix', jsonb_build_object(
      'schoolOnly', (select count(*) from segments where school_access and not home_access),
      'schoolAndHome', (select count(*) from segments where school_access and home_access),
      'homeOnly', (select count(*) from segments where not school_access and home_access),
      'inactive', (select count(*) from segments where not school_access and not home_access)
    ),
    'growth', jsonb_build_object(
      'schoolStudents', (select count(*) from segments where school_access),
      'parentLinked', (select count(*) from segments where school_access and parent_linked),
      'homeActivated', (select count(*) from segments where school_access and home_access),
      'parentLinkedNoHome', (select count(*) from segments where school_access and parent_linked and not home_access)
    ),
    'activity', jsonb_build_object(
      'activeToday', activity.active_today, 'active7d', activity.active_7d, 'active30d', activity.active_30d,
      'previous7d', activity.previous_7d, 'previous30d', activity.previous_30d, 'learners7d', activity.learners_7d,
      'lessonsToday', activity.lessons_today, 'lessons7d', activity.lessons_7d, 'quizzes7d', activity.quizzes_7d, 'assessments30d', activity.assessments_30d,
      'newStudents7d', (select count(*) from public.students student cross join boundaries boundary where student.created_at >= boundary.today_start - interval '6 days' and student.created_at < boundary.tomorrow_start),
      'newStudents30d', (select count(*) from public.students student cross join boundaries boundary where student.created_at >= boundary.today_start - interval '29 days' and student.created_at < boundary.tomorrow_start),
      'newParentLinks7d', (select count(*) from public.parent_student_links link cross join boundaries boundary where link.status = 'active' and link.linked_at >= boundary.today_start - interval '6 days' and link.linked_at < boundary.tomorrow_start),
      'newHomeActivations7d', (select count(*) from public.student_access_entitlements entitlement cross join boundaries boundary where entitlement.access_source = 'home' and entitlement.status = 'active' and entitlement.created_at >= boundary.today_start - interval '6 days' and entitlement.created_at < boundary.tomorrow_start)
    ),
    'attention', (select coalesce(jsonb_agg(jsonb_build_object('schoolId', id, 'schoolName', name, 'severity', severity, 'category', category, 'detail', detail) order by case severity when 'critical' then 1 when 'attention' then 2 when 'information' then 3 else 4 end, name), '[]'::jsonb) from attention),
    'recentChanges', (select coalesce(jsonb_agg(to_jsonb(item) order by item."createdAt" desc), '[]'::jsonb) from (select created_at as "createdAt", title, source, entity_id as "entityId", reason from changes order by created_at desc limit 12) item)
  ) into v_result
  from activity;
  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_platform_admin_engagement_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_result jsonb;
begin
  if not public.is_platform_owner() then raise exception 'Platform owner access required' using errcode = '42501'; end if;
  with boundary as (select (date_trunc('day',now() at time zone 'Australia/Melbourne')+interval '1 day') at time zone 'Australia/Melbourne' as tomorrow),
  current_licence as (
    select distinct on (licence.school_id) licence.*
    from public.school_licence_entitlements licence
    join public.academic_years year on year.id=licence.academic_year_id
    order by licence.school_id,
      (year.calendar_year=extract(year from (now() at time zone 'Australia/Melbourne'))::integer) desc,
      year.calendar_year desc
  ), school_students as (
    select entitlement.school_id,entitlement.student_id
    from public.student_access_entitlements entitlement
    join current_licence licence on licence.school_id=entitlement.school_id and licence.academic_year_id=entitlement.academic_year_id
    join public.students student on student.id=entitlement.student_id and student.archived_at is null
    where entitlement.access_source='school' and entitlement.status='active'
      and entitlement.starts_at<=now() and (entitlement.ends_at is null or entitlement.ends_at>=now())
    group by entitlement.school_id,entitlement.student_id
  ),
  events as (
    select assigned.school_id, activity.student_id, activity.occurred_at as completed_at, activity.kind
    from public.platform_admin_student_activity() activity
    join school_students assigned on assigned.student_id = activity.student_id
  ), school_counts as (select school_id,count(*)::integer students from school_students group by school_id), rows as (
    select school.id,school.name,coalesce(sc.students,0) students,
      count(distinct e.student_id) filter(where e.completed_at>=b.tomorrow-interval '7 days' and e.completed_at<b.tomorrow)::integer active_7d,
      count(distinct e.student_id) filter(where e.kind in ('lesson','quiz','assessment') and e.completed_at>=b.tomorrow-interval '7 days' and e.completed_at<b.tomorrow)::integer learners_7d,
      count(*) filter(where e.kind='lesson' and e.completed_at>=b.tomorrow-interval '7 days' and e.completed_at<b.tomorrow)::integer lessons_7d,
      count(*) filter(where e.kind='quiz' and e.completed_at>=b.tomorrow-interval '7 days' and e.completed_at<b.tomorrow)::integer quizzes_7d,
      count(*) filter(where e.kind='assessment' and e.completed_at>=b.tomorrow-interval '30 days' and e.completed_at<b.tomorrow)::integer assessments_30d,max(e.completed_at) last_activity
    from public.schools school cross join boundary b left join school_counts sc on sc.school_id=school.id left join events e on e.school_id=school.id where school.status<>'archived' group by school.id,school.name,sc.students
  ) select jsonb_build_object('generatedAt',now(),'timezone','Australia/Melbourne','thresholds',jsonb_build_object('strong',60,'healthy',30,'low',1,'inactiveDays',30),'schools',coalesce(jsonb_agg(jsonb_build_object('schoolId',id,'schoolName',name,'students',students,'active7d',active_7d,'learners7d',learners_7d,'activePercent',case when students=0 then 0 else round(100.0*active_7d/students,1) end,'lessons7d',lessons_7d,'quizzes7d',quizzes_7d,'assessments30d',assessments_30d,'lessonsPerActive',case when learners_7d=0 then 0 else round(1.0*lessons_7d/learners_7d,1) end,'lastActivity',last_activity,'status',case when last_activity is null or last_activity<now()-interval '30 days' then 'Inactive' when students>0 and 100.0*active_7d/students>=60 then 'Strong' when students>0 and 100.0*active_7d/students>=30 then 'Healthy' else 'Low' end) order by name),'[]'::jsonb)) into v_result from rows;
  return v_result;
end; $function$;

CREATE OR REPLACE FUNCTION public.get_platform_admin_school_summaries_pa2()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb;
begin
  if not public.is_platform_owner() then raise exception 'Platform owner access required' using errcode = '42501'; end if;
  with current_licence as (
    select distinct on (licence.school_id) licence.*, year.name as academic_year, year.calendar_year
    from public.school_licence_entitlements licence
    join public.academic_years year on year.id = licence.academic_year_id
    order by licence.school_id, (year.calendar_year = extract(year from current_date)::integer) desc, year.calendar_year desc
  ),
  school_students as (
    select entitlement.school_id, entitlement.student_id
    from public.student_access_entitlements entitlement
    join current_licence licence on licence.school_id = entitlement.school_id and licence.academic_year_id = entitlement.academic_year_id
    where entitlement.access_source = 'school' and entitlement.status = 'active'
    group by entitlement.school_id, entitlement.student_id
  ),
  people as (
    select school.id as school_id,
      count(distinct student.student_id)::integer as students,
      count(distinct membership.user_id) filter (where membership.status = 'active')::integer as educators,
      count(distinct membership.user_id) filter (where membership.status = 'active' and membership.role in ('school_admin', 'principal'))::integer as school_admins,
      count(distinct link.parent_user_id) filter (where link.status = 'active')::integer as parents_linked,
      count(distinct home.student_id) filter (where home.status = 'active')::integer as home_users
    from public.schools school
    left join school_students student on student.school_id = school.id
    left join public.school_memberships membership on membership.school_id = school.id
    left join public.parent_student_links link on link.student_id = student.student_id
    left join public.student_access_entitlements home on home.student_id = student.student_id and home.access_source = 'home'
    group by school.id
  ),
  activity as (
    select student.school_id, max(activity.occurred_at) as last_active
    from public.platform_admin_student_activity() activity
    join public.students student on student.id = activity.student_id
    group by student.school_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', school.id, 'name', school.name, 'code', school.school_code,
    'status', coalesce(licence.status, case school.status when 'suspended' then 'paused' else school.status end),
    'academicYear', licence.academic_year, 'calendarYear', licence.calendar_year,
    'seatLimit', coalesce(licence.seat_limit, 0), 'used', coalesce(people.students, 0),
    'available', greatest(coalesce(licence.seat_limit, 0) - coalesce(people.students, 0), 0),
    'students', coalesce(people.students, 0), 'educators', coalesce(people.educators, 0),
    'schoolAdmins', coalesce(people.school_admins, 0), 'parentsLinked', coalesce(people.parents_linked, 0),
    'homeUsers', coalesce(people.home_users, 0),
    'homeActivationPercent', case when coalesce(people.students, 0) = 0 then 0 else round(100.0 * people.home_users / people.students, 1) end,
    'utilisationPercent', case when coalesce(licence.seat_limit, 0) = 0 then 0 else round(100.0 * people.students / licence.seat_limit, 1) end,
    'lastActive', activity.last_active, 'billingStatus', coalesce(licence.billing_status, 'free'),
    'licenceEndDate', licence.end_date,
    'attention', to_jsonb(array_remove(array[
      case when coalesce(people.school_admins, 0) = 0 and school.status <> 'archived' then 'No School Admin' end,
      case when coalesce(licence.seat_limit, 0) > 0 and 100.0 * coalesce(people.students, 0) / licence.seat_limit >= 90 then 'Seat Limit Nearly Full' end,
      case when licence.status = 'trial' then 'Trial' end,
      case when licence.status = 'paused' then 'Paused' end,
      case when licence.status = 'archived' then 'Archived' end,
      case when licence.end_date between current_date and current_date + 30 then 'Licence Ending Soon' end
    ]::text[], null))
  ) order by school.name), '[]'::jsonb) into v_result
  from public.schools school
  left join current_licence licence on licence.school_id = school.id
  left join people on people.school_id = school.id
  left join activity on activity.school_id = school.id;
  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_platform_admin_home_users()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb;
begin
  if not public.is_platform_owner() then
    raise exception 'Platform owner access required' using errcode='42501';
  end if;

  with home_students as (
    select
      student.id student_id,
      student.display_name student_name,
      student.username,
      coalesce(student.school_year_level, student.year_level) year_level,
      code.code explorer_code,
      school.name school_name,
      home.billing_status,
      home.starts_at home_started_at,
      home.ends_at home_ends_at,
      case
        when exists (
          select 1
          from public.student_access_entitlements school_entitlement
          where school_entitlement.student_id = student.id
            and school_entitlement.access_source = 'school'
            and school_entitlement.status = 'active'
            and school_entitlement.starts_at <= now()
            and (school_entitlement.ends_at is null or school_entitlement.ends_at >= now())
        ) then 'school_and_home'
        else 'home_only'
      end segment
    from public.student_access_entitlements home
    join public.students student on student.id = home.student_id
    left join public.schools school on school.id = student.school_id
    left join lateral (
      select explorer.code
      from public.student_explorer_codes explorer
      where explorer.student_id = student.id and explorer.status = 'active'
      order by explorer.created_at desc
      limit 1
    ) code on true
    where home.access_source = 'home'
      and home.status = 'active'
      and home.starts_at <= now()
      and (home.ends_at is null or home.ends_at >= now())
      and student.archived_at is null
      and coalesce(student.identity_status, 'active') = 'active'
  ),
  last_activity as (
    select activity.student_id, max(activity.occurred_at) last_active_at
    from public.platform_admin_student_activity() activity
    group by activity.student_id
  ),
  rows as (
    select
      home_students.*,
      last_activity.last_active_at,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'parentUserId', profile.user_id,
          'parentName', profile.display_name,
          'parentEmail', profile.email,
          'relationship', link.relationship,
          'linkedAt', link.linked_at
        ) order by profile.display_name nulls last, profile.email nulls last)
        from public.parent_student_links link
        left join public.user_profiles profile on profile.user_id = link.parent_user_id
        where link.student_id = home_students.student_id
          and link.status = 'active'
      ), '[]'::jsonb) parents
    from home_students
    left join last_activity on last_activity.student_id = home_students.student_id
  )
  select jsonb_build_object(
    'generatedAt', now(),
    'timezone', 'Australia/Melbourne',
    'totals', jsonb_build_object(
      'homeUsers', count(*),
      'homeOnly', count(*) filter (where segment = 'home_only'),
      'schoolAndHome', count(*) filter (where segment = 'school_and_home'),
      'linkedParents', coalesce(sum(jsonb_array_length(parents)), 0),
      'parentEmails', coalesce(sum((
        select count(*)
        from jsonb_array_elements(parents) parent
        where nullif(parent->>'parentEmail', '') is not null
      )), 0),
      'withoutParentEmail', count(*) filter (
        where not exists (
          select 1
          from jsonb_array_elements(parents) parent
          where nullif(parent->>'parentEmail', '') is not null
        )
      )
    ),
    'students', coalesce(jsonb_agg(jsonb_build_object(
      'studentId', student_id,
      'studentName', student_name,
      'username', username,
      'yearLevel', year_level,
      'explorerCode', explorer_code,
      'segment', segment,
      'schoolName', school_name,
      'billingStatus', billing_status,
      'homeStartedAt', home_started_at,
      'homeEndsAt', home_ends_at,
      'lastActiveAt', last_active_at,
      'parents', parents
    ) order by student_name), '[]'::jsonb)
  ) into v_result
  from rows;

  return coalesce(v_result, jsonb_build_object(
    'generatedAt', now(),
    'timezone', 'Australia/Melbourne',
    'totals', jsonb_build_object('homeUsers', 0, 'homeOnly', 0, 'schoolAndHome', 0, 'linkedParents', 0, 'parentEmails', 0, 'withoutParentEmail', 0),
    'students', '[]'::jsonb
  ));
end;
$function$;

CREATE OR REPLACE FUNCTION public.search_platform_admin_users(p_query text DEFAULT ''::text, p_user_type text DEFAULT 'all'::text, p_segment text DEFAULT 'all'::text, p_activity text DEFAULT 'all'::text, p_school_id uuid DEFAULT NULL::uuid, p_page integer DEFAULT 1, p_page_size integer DEFAULT 25)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_result jsonb; v_query text:=lower(trim(coalesce(p_query,''))); v_page integer:=greatest(p_page,1); v_size integer:=least(greatest(p_page_size,1),100);
begin
  if not public.is_platform_owner() then raise exception 'Platform owner access required' using errcode='42501'; end if;
  with last_activity as (
    select activity.student_id, max(activity.occurred_at) completed_at
    from public.platform_admin_student_activity() activity
    group by activity.student_id
  ), student_rows as (
    select s.id,'student'::text user_type,s.display_name name,s.username identifier,coalesce(code.code,'') explorer_code,coalesce(code.code_normalised,'') code_normalised,coalesce(s.school_year_level,s.year_level) detail,school.name school_name,array_remove(array[s.school_id],null::uuid) school_ids,
      (select string_agg(distinct class.name,', ' order by class.name) from public.class_enrollments enrolment join public.classes class on class.id=enrolment.class_id where enrolment.student_id=s.id and enrolment.status='active' and enrolment.ended_at is null) class_name,
      exists(select 1 from public.parent_student_links l where l.student_id=s.id and l.status='active') parent_linked,
      case when s.archived_at is not null then 'inactive' when school_ent.student_id is not null and home_ent.student_id is not null then 'school_and_home' when school_ent.student_id is not null then 'school_only' when home_ent.student_id is not null then 'home_only' else 'inactive' end segment,
      s.archived_at is null active,la.completed_at last_activity
    from public.students s left join public.schools school on school.id=s.school_id
    left join lateral(select code.code,code.code_normalised from public.student_explorer_codes code where code.student_id=s.id and code.status='active' order by code.created_at desc limit 1) code on true
    left join lateral(select e.student_id from public.student_access_entitlements e where e.student_id=s.id and e.access_source='school' and e.status='active' limit 1) school_ent on true
    left join lateral(select e.student_id from public.student_access_entitlements e where e.student_id=s.id and e.access_source='home' and e.status='active' limit 1) home_ent on true
    left join last_activity la on la.student_id=s.id
  ), adult_rows as (
    select profile.user_id id,case when (exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) or auth_user.raw_user_meta_data->>'role'='parent') then 'parent' else 'educator' end user_type,
      coalesce(profile.display_name,profile.email,'User') name,profile.email identifier,'' explorer_code,'' code_normalised,
      case when (exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) or auth_user.raw_user_meta_data->>'role'='parent') then 'Parent' else coalesce((select string_agg(distinct m.role,', ') from public.school_memberships m where m.user_id=profile.user_id),'Educator') end detail,
      coalesce((select string_agg(distinct school.name,', ' order by school.name) from public.school_memberships m join public.schools school on school.id=m.school_id where m.user_id=profile.user_id),(select string_agg(distinct school.name,', ' order by school.name) from public.parent_student_links l join public.students child on child.id=l.student_id left join public.schools school on school.id=child.school_id where l.parent_user_id=profile.user_id)) school_name,
      coalesce((select array_agg(distinct m.school_id) from public.school_memberships m where m.user_id=profile.user_id),(select array_agg(distinct child.school_id) from public.parent_student_links l join public.students child on child.id=l.student_id where l.parent_user_id=profile.user_id and child.school_id is not null),'{}'::uuid[]) school_ids,
      null::text class_name,exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) parent_linked,
      case when exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) then 'parent_linked' when auth_user.raw_user_meta_data->>'role'='parent' then 'parent_no_child' else 'educator' end segment,profile.status='active' active,auth_user.last_sign_in_at last_activity
    from public.user_profiles profile
    left join auth.users auth_user on auth_user.id=profile.user_id
    where (exists(select 1 from public.parent_student_links l where l.parent_user_id=profile.user_id) or auth_user.raw_user_meta_data->>'role'='parent') or exists(select 1 from public.school_memberships m where m.user_id=profile.user_id)
  ), users as (select * from student_rows union all select * from adult_rows), filtered as (
    select * from users where (p_user_type='all' or user_type=p_user_type)
      and (p_school_id is null or p_school_id=any(school_ids))
      and (p_segment='all' or segment=p_segment or (p_segment='parent_linked' and parent_linked) or (p_segment='no_parent_linked' and user_type='student' and not parent_linked) or (p_segment='home_active' and user_type='student' and segment in ('school_and_home','home_only')) or (p_segment='no_home_access' and user_type='student' and segment in ('school_only','inactive')))
      and (p_activity='all' or (p_activity='active_7d' and last_activity>=now()-interval '7 days') or (p_activity='inactive_14d' and (last_activity is null or last_activity<now()-interval '14 days')) or (p_activity='inactive' and not active))
      and (v_query='' or lower(coalesce(name,'')) like '%'||v_query||'%' or lower(coalesce(identifier,'')) like '%'||v_query||'%' or code_normalised=public.normalise_explorer_code(v_query))
  ), paged as (select * from filtered order by lower(name),id offset (v_page-1)*v_size limit v_size)
  select jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'userType',user_type,'name',name,'identifier',identifier,'explorerCode',nullif(explorer_code,''),'detail',detail,'schoolName',school_name,'className',class_name,'segment',segment,'parentLinked',parent_linked,'active',active,'lastActivity',last_activity) order by lower(name),id) from paged),'[]'::jsonb),'total',(select count(*) from filtered),'page',v_page,'pageSize',v_size,'schools',(select coalesce(jsonb_agg(jsonb_build_object('id',school.id,'name',school.name) order by school.name),'[]'::jsonb) from public.schools school where school.status<>'archived')) into v_result;
  return v_result;
end; $function$;

commit;
