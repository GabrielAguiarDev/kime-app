-- Aniversariantes da semana (2026-11-26): staff-only list of active members
-- (except the caller) whose birthday falls in the academy's current week
-- (Monday–Sunday). Only the day of the birthday is returned, never the year.
-- The owner sees every member; an instructor only the members of the
-- modalities they are linked to (active student enrollments, linked staff).
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
create function pg_temp.login(u uuid) returns void language plpgsql as $$begin
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
end$$;
create function pg_temp.admin() returns void language plpgsql as $$begin perform set_config('role','postgres',true);end$$;
grant execute on function pg_temp.login(uuid),pg_temp.admin() to public;

-- 1 owner (today) · 2 instructor BJJ (today) · 3 Ana BJJ (Monday) · 4 Bia Boxe (Sunday) · 5 Caio BJJ (last Sunday)
-- 6 Davi BJJ (next Monday) · 7 Edu (today, pending) · 8 Fabi BJJ (no birth date) · 9 Gil (today, other academy only)
-- 10 instructor Boxe (Monday) · 11 instructor BJJ (Tuesday) · 12 Ivo BJJ ended (today) · 13 instructor without modality (today)
insert into auth.users(id,email,raw_user_meta_data)
select ('b2000000-0000-0000-0000-0000000000'||lpad(n::text,2,'0'))::uuid, 'u'||n||'@bd.test', json_build_object('full_name','U'||n)::jsonb
from generate_series(1,13) n;
select pg_temp.login('b2000000-0000-0000-0000-000000000001');
create temp table ids(k text primary key,v uuid);grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$select v from ids where ids.k=$1$$;
grant execute on function pg_temp.id(text) to public;
insert into ids values('academy',public.create_academy('Team',array['BJJ','Boxe']));
select pg_temp.login('b2000000-0000-0000-0000-000000000009');
insert into ids values('other',public.create_academy('Outra',array['BJJ']));
select pg_temp.admin();
insert into ids select name,id from public.academy_modalities where academy_id=pg_temp.id('academy');
create function pg_temp.today() returns date language sql as $$select private.academy_local_date(pg_temp.id('academy'))$$;
create function pg_temp.monday() returns date language sql as $$select pg_temp.today()-(extract(isodow from pg_temp.today())::int-1)$$;
create function pg_temp.u(n int) returns uuid language sql as $$select ('b2000000-0000-0000-0000-0000000000'||lpad(n::text,2,'0'))::uuid$$;
create function pg_temp.mid(n int) returns uuid language sql as $$select id from public.memberships where user_id=pg_temp.u(n) and academy_id=pg_temp.id('academy')$$;
-- Born 28 years before that day (same leap cycle, so Feb 29 stays Feb 29).
create function pg_temp.born(d date) returns date language sql as $$select (d - interval '28 years')::date$$;
grant execute on function pg_temp.today(),pg_temp.monday(),pg_temp.u(int),pg_temp.mid(int),pg_temp.born(date) to public;
insert into public.memberships(user_id,academy_id,role,status) values
(pg_temp.u(2),pg_temp.id('academy'),'instructor','active'),
(pg_temp.u(3),pg_temp.id('academy'),'student','active'),
(pg_temp.u(4),pg_temp.id('academy'),'student','active'),
(pg_temp.u(5),pg_temp.id('academy'),'student','active'),
(pg_temp.u(6),pg_temp.id('academy'),'student','active'),
(pg_temp.u(7),pg_temp.id('academy'),'student','pending'),
(pg_temp.u(8),pg_temp.id('academy'),'student','active'),
(pg_temp.u(10),pg_temp.id('academy'),'instructor','active'),
(pg_temp.u(11),pg_temp.id('academy'),'instructor','active'),
(pg_temp.u(12),pg_temp.id('academy'),'student','active'),
(pg_temp.u(13),pg_temp.id('academy'),'instructor','active');
insert into public.student_modality_enrollments(membership_id,modality_id,status) values
(pg_temp.mid(3),pg_temp.id('BJJ'),'active'),
(pg_temp.mid(4),pg_temp.id('Boxe'),'active'),
(pg_temp.mid(5),pg_temp.id('BJJ'),'active'),
(pg_temp.mid(6),pg_temp.id('BJJ'),'active'),
(pg_temp.mid(8),pg_temp.id('BJJ'),'active'),
(pg_temp.mid(12),pg_temp.id('BJJ'),'ended');
insert into public.instructor_modalities(membership_id,academy_id,modality_id) values
(pg_temp.mid(2),pg_temp.id('academy'),pg_temp.id('BJJ')),
(pg_temp.mid(10),pg_temp.id('academy'),pg_temp.id('Boxe')),
(pg_temp.mid(11),pg_temp.id('academy'),pg_temp.id('BJJ'));
update public.profiles set birth_date=pg_temp.born(pg_temp.today()) where id in (pg_temp.u(1),pg_temp.u(2),pg_temp.u(7),pg_temp.u(9),pg_temp.u(12),pg_temp.u(13));
update public.profiles set birth_date=pg_temp.born(pg_temp.monday()) where id in (pg_temp.u(3),pg_temp.u(10));
update public.profiles set birth_date=pg_temp.born(pg_temp.monday()+1) where id=pg_temp.u(11);
update public.profiles set birth_date=pg_temp.born(pg_temp.monday()+6) where id=pg_temp.u(4);
update public.profiles set birth_date=pg_temp.born(pg_temp.monday()-1) where id=pg_temp.u(5);
update public.profiles set birth_date=pg_temp.born(pg_temp.monday()+7) where id=pg_temp.u(6);

-- ------------------------------------------------------------------ owner ---
select pg_temp.login(pg_temp.u(1));
select is((select array_agg(user_id order by user_id) from public.week_birthdays(pg_temp.id('academy'))),
  array[pg_temp.u(2),pg_temp.u(3),pg_temp.u(4),pg_temp.u(10),pg_temp.u(11),pg_temp.u(12),pg_temp.u(13)],
  'owner sees every active member with a birthday this week (any modality), not themselves');
select is((select birthday from public.week_birthdays(pg_temp.id('academy')) where user_id=pg_temp.u(3)),pg_temp.monday(),'birthday is this week''s day (Monday), not the birth date');
select is((select birthday from public.week_birthdays(pg_temp.id('academy')) where user_id=pg_temp.u(4)),pg_temp.monday()+6,'Sunday is in the week');
select ok((select user_id from public.week_birthdays(pg_temp.id('academy')) limit 1) in (pg_temp.u(3),pg_temp.u(10)),'ordered by day (Monday first)');
select is((select membership_id from public.week_birthdays(pg_temp.id('academy')) where user_id=pg_temp.u(3)),pg_temp.mid(3),'membership_id returned');
select is((select count(*)::int from public.week_birthdays(pg_temp.id('academy')) where user_id in (pg_temp.u(5),pg_temp.u(6))),0,'last Sunday and next Monday excluded');
select is((select count(*)::int from public.week_birthdays(pg_temp.id('academy')) where user_id in (pg_temp.u(7),pg_temp.u(8),pg_temp.u(9))),0,'pending, no birth date and non-members excluded');

-- ------------------------------------------------------------- instructors ---
select pg_temp.login(pg_temp.u(2));
select is((select array_agg(user_id order by user_id) from public.week_birthdays(pg_temp.id('academy'))),
  array[pg_temp.u(3),pg_temp.u(11)],
  'BJJ instructor: BJJ students (active enrollment) and the other BJJ instructor; not Boxe, not an ended enrollment, not the owner');
select pg_temp.login(pg_temp.u(10));
select is((select array_agg(user_id order by user_id) from public.week_birthdays(pg_temp.id('academy'))),
  array[pg_temp.u(4)],'Boxe instructor: only the Boxe student');
select pg_temp.login(pg_temp.u(13));
select is((select count(*)::int from public.week_birthdays(pg_temp.id('academy'))),0,'instructor without modality sees nobody');

-- The owner linked to BJJ shows up for the BJJ instructor.
select pg_temp.admin();
insert into public.instructor_modalities(membership_id,academy_id,modality_id) values(pg_temp.mid(1),pg_temp.id('academy'),pg_temp.id('BJJ'));
select pg_temp.login(pg_temp.u(2));
select is((select count(*)::int from public.week_birthdays(pg_temp.id('academy')) where user_id=pg_temp.u(1)),1,'owner linked to BJJ: listed for the BJJ instructor');
-- An instructor in both modalities sees both.
select pg_temp.admin();
insert into public.instructor_modalities(membership_id,academy_id,modality_id) values(pg_temp.mid(2),pg_temp.id('academy'),pg_temp.id('Boxe'));
select pg_temp.login(pg_temp.u(2));
select is((select array_agg(user_id order by user_id) from public.week_birthdays(pg_temp.id('academy'))),
  array[pg_temp.u(1),pg_temp.u(3),pg_temp.u(4),pg_temp.u(10),pg_temp.u(11)],'instructor in BJJ and Boxe: members of both');

-- ------------------------------------------------------------ permissions ---
select pg_temp.login(pg_temp.u(3));
select throws_ok(format('select * from public.week_birthdays(%L)',pg_temp.id('academy')),'42501','forbidden','student gets forbidden');
select pg_temp.login(pg_temp.u(9));
select throws_ok(format('select * from public.week_birthdays(%L)',pg_temp.id('academy')),'42501','forbidden','staff of another academy gets forbidden');
select pg_temp.admin();
select set_config('request.jwt.claims','',true);
grant select on ids to anon;
set local role anon;
select throws_ok(format('select * from public.week_birthdays(%L)',pg_temp.id('academy')),'42501',null,'anon cannot execute');
select pg_temp.admin();

select * from finish();
rollback;
