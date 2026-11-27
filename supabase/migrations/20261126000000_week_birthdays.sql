-- =============================================================================
-- Kimi — "Aniversariantes da semana" (user request, 2026-11-26)
--
-- public.week_birthdays(academy): staff only (owner and instructors). Active
-- members of the academy (any role, except the caller) whose birthday falls in
-- the current week of the academy calendar (Monday–Sunday). Returns only the
-- day of the birthday this week, never the birth year: birth_date itself stays
-- readable by staff only for competitors (get_profile_details).
-- Born on Feb 29: celebrated on Feb 28 in non-leap years.
-- =============================================================================

create function public.week_birthdays(p_academy_id uuid)
returns table (membership_id uuid, user_id uuid, birthday date)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_monday date;
begin
  if (select auth.uid()) is null or not private.is_staff(p_academy_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_today := private.academy_local_date(p_academy_id);
  v_monday := v_today - (extract(isodow from v_today)::int - 1);

  return query
  select m.id, m.user_id, d.day::date
  from generate_series(v_monday, v_monday + 6, interval '1 day') as d(day)
  join public.profiles p on p.birth_date is not null and (
    to_char(p.birth_date, 'MM-DD') = to_char(d.day, 'MM-DD')
    or (
      to_char(p.birth_date, 'MM-DD') = '02-29'
      and to_char(d.day, 'MM-DD') = '02-28'
      and extract(day from (make_date(extract(year from d.day)::int, 3, 1) - 1)) = 28
    )
  )
  join public.memberships m on m.user_id = p.id
  where m.academy_id = p_academy_id
    and m.status = 'active'
    and m.user_id <> (select auth.uid())
  order by d.day, m.id;
end;
$$;
revoke all on function public.week_birthdays(uuid) from public, anon;
grant execute on function public.week_birthdays(uuid) to authenticated;
