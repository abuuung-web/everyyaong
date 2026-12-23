-- 게시자의 글을 모아 볼 수 있게, 게시자를 구분하는 값을 feed에 더한다.
-- 이름은 겹칠 수 있고 계정 id는 밖에 내보내지 않으므로, id를 한쪽으로만 바꾼 값을 쓴다.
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
where not r.hidden or p.user_id = (select auth.uid());
