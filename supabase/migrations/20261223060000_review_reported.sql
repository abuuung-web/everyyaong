-- 관리자가 신고 목록에서 해당 글과 댓글로 가서 확인할 수 있게 한다.
-- 1) 관리자는 신고로 숨겨진 글과 댓글도 본다(hidden으로 표시된다).
--    로그인하지 않은 사람은 is_admin()을 부를 수 없으므로 admins 표를 바로 본다.
create or replace view public.feed with (security_barrier) as
select
  p.id, p.cat_id, p.photo_paths, p.building_id, p.coat, p.cat_name, p.health, p.more_health, p.traits, p.fed, p.caption, p.tags, p.created_at,
  (select count(*)::int from public.likes l where l.post_id = p.id) as likes,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = (select auth.uid())) as liked,
  exists (select 1 from public.favorites v where v.cat_id = p.cat_id and v.user_id = (select auth.uid())) as favorited,
  (
    select count(*)::int from public.comments c
    where c.post_id = p.id and (
      select count(*) from public.comment_reports cr
      where cr.comment_id = c.id and cr.created_at > coalesce(c.reviewed_at, '-infinity')
    ) < 3
  ) as comments,
  coalesce(p.user_id = (select auth.uid()), false) as mine,
  r.hidden,
  (select f.name from public.profiles f where f.user_id = p.user_id) as author,
  (select count(*)::int from public.sightings s where s.post_id = p.id and s.seen_on = (now() at time zone 'Asia/Seoul')::date) as seen_today,
  exists (
    select 1 from public.sightings s
    where s.post_id = p.id and s.user_id = (select auth.uid()) and s.seen_on = (now() at time zone 'Asia/Seoul')::date
  ) as seen_by_me,
  -- 글을 올린 것도 본 것으로 친다.
  greatest(p.created_at, (select max(s.created_at) from public.sightings s where s.post_id = p.id)) as last_seen,
  md5(p.user_id::text) as author_key
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid()));

create or replace view public.comment_list with (security_barrier) as
select
  c.id, c.post_id, c.body, c.created_at,
  (select f.name from public.profiles f where f.user_id = c.user_id) as author,
  coalesce(c.user_id = (select auth.uid()), false) as mine,
  r.hidden
from public.comments c
cross join lateral (
  select count(*) >= 3 as hidden from public.comment_reports r
  where r.comment_id = c.id and r.created_at > coalesce(c.reviewed_at, '-infinity')
) r
where exists (select 1 from public.feed f where f.id = c.post_id)
  and (not r.hidden or c.user_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- 2) 신고된 댓글이 어느 글에 달렸는지 함께 알려 준다.
drop function public.reported_comments();
create function public.reported_comments()
returns table (id uuid, post_id uuid, body text, author text, created_at timestamptz, reasons text[], hidden boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.post_id, c.body, (select f.name from public.profiles f where f.user_id = c.user_id), c.created_at,
    array_agg(r.reason order by r.created_at), count(*) >= 3
  from public.comments c
  join public.comment_reports r on r.comment_id = c.id and r.created_at > coalesce(c.reviewed_at, '-infinity')
  where public.is_admin()
  group by c.id
  order by count(*) desc, c.created_at desc;
$$;
revoke execute on function public.reported_comments() from public, anon, authenticated;
grant execute on function public.reported_comments() to authenticated;
