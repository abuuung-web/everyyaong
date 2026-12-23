-- 프로필 사진. 사진은 고양이 사진과 같은 photos 저장소에 올리고, 여기에는 파일 이름만 적는다.
-- 올리지 않은 사람은 화면에서 이름으로 기본 그림을 만들어 보여 준다.
alter table public.profiles add column avatar_path text check (avatar_path ~ '^[0-9a-f-]{36}\.jpg$');
grant update (avatar_path) on public.profiles to authenticated;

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
  md5(p.user_id::text) as author_key,
  (select count(*)::int from public.sightings s where s.post_id = p.id and s.on_site and s.seen_on = (now() at time zone 'Asia/Seoul')::date) as seen_on_site,
  (
    select case when d.days >= 30 then 3 when d.days >= 10 then 2 when d.days >= 3 then 1 else 0 end
    from (select count(distinct s.seen_on) as days from public.sightings s where s.user_id = p.user_id and s.on_site) d
  ) as author_level,
  (select f.avatar_path from public.profiles f where f.user_id = p.user_id) as author_avatar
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
  r.hidden,
  (
    select case when d.days >= 30 then 3 when d.days >= 10 then 2 when d.days >= 3 then 1 else 0 end
    from (select count(distinct s.seen_on) as days from public.sightings s where s.user_id = c.user_id and s.on_site) d
  ) as author_level,
  (select f.avatar_path from public.profiles f where f.user_id = c.user_id) as author_avatar
from public.comments c
cross join lateral (
  select count(*) >= 3 as hidden from public.comment_reports r
  where r.comment_id = c.id and r.created_at > coalesce(c.reviewed_at, '-infinity')
) r
where exists (select 1 from public.feed f where f.id = c.post_id)
  and (not r.hidden or c.user_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
