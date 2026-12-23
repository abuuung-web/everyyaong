-- 현장에서 남긴 "오늘 봤어요". 그 건물 가까이에서 눌렀는지만 적고, 위치 자체는 받지도 저장하지도 않는다.
-- 가까운지는 누른 사람의 기기가 판단하므로, 참고용 표시다.
alter table public.sightings add column on_site boolean not null default false;
grant insert (on_site) on public.sightings to authenticated;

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
  (select count(*)::int from public.sightings s where s.post_id = p.id and s.on_site and s.seen_on = (now() at time zone 'Asia/Seoul')::date) as seen_on_site
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
