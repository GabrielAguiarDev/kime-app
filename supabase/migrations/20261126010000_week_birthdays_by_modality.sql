-- =============================================================================
-- Kimi — "Aniversariantes da semana" by modality (user decision, 2026-11-26)
--
-- The owner keeps seeing every active member. An instructor sees only the
-- members of the modalities they are linked to (public.instructor_modalities):
-- students with an active enrollment in one of them
-- (student_modality_enrollments.status = 'active') and staff linked to one of
-- them. An instructor with no modality sees nobody.
-- Everything else as in 20261126000000_week_birthdays.sql.
-- =============================================================================

create or replace function public.week_birthdays(p_academy_id uuid)
returns table (membership_id uuid, user_id uuid, birthday date)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_me public.memberships%rowtype;
  v_today date;
  v_monday date;
begin
  select * into v_me from public.memberships m
  where m.academy_id = p_academy_id and m.user_id = v_uid and m.status = 'active'
    and m.role in ('owner', 'instructor');
  if v_uid is null or not found then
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
    and m.user_id <> v_uid
    and (
      v_me.role = 'owner'
      or exists (
        select 1 from public.instructor_modalities mine
        where mine.membership_id = v_me.id
          and (
            exists (
              select 1 from public.student_modality_enrollments e
              where e.membership_id = m.id and e.modality_id = mine.modality_id and e.status = 'active'
            )
            or exists (
              select 1 from public.instructor_modalities theirs
              where theirs.membership_id = m.id and theirs.modality_id = mine.modality_id
            )
          )
      )
    )
  order by d.day, m.id;
end;
$$;
