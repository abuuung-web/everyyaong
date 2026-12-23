-- 상태를 여러 개 고를 수 있게 한다. 가장 눈여겨볼 상태는 그대로 health에 두고(지도와 목록의 색에 쓴다),
-- 함께 고른 나머지를 more_health에 담는다.
alter table public.posts add column more_health text[] not null default '{}';
alter table public.posts add constraint posts_more_health_check check (
  more_health <@ array['건강해 보여요', '조금 걱정돼요', '다친 것 같아요', '임신한 것 같아요', '감기 걸린 것 같아요', '눈곱이 끼었어요', '잘 모르겠어요']
  and not health = any (more_health)
);
grant insert (more_health), update (more_health) on public.posts to authenticated;

create or replace view public.feed with (security_barrier) as
select
  p.id, p.photo_paths, p.building_id, p.coat, p.cat_name, p.health, p.fed, p.caption, p.tags, p.created_at,
  (select count(*)::int from public.likes l where l.post_id = p.id) as likes,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = (select auth.uid())) as liked,
  exists (select 1 from public.favorites v where v.post_id = p.id and v.user_id = (select auth.uid())) as favorited,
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
  p.traits,
  (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', x.id, 'path', x.photo_path, 'created_at', x.created_at,
      'author', (select f.name from public.profiles f where f.user_id = x.user_id),
      'mine', coalesce(x.user_id = (select auth.uid()), false)
    ) order by x.created_at), '[]'::jsonb)
    from public.post_photos x where x.post_id = p.id
  ) as added,
  (select count(*)::int from public.sightings s where s.post_id = p.id and s.seen_on = (now() at time zone 'Asia/Seoul')::date) as seen_today,
  exists (
    select 1 from public.sightings s
    where s.post_id = p.id and s.user_id = (select auth.uid()) and s.seen_on = (now() at time zone 'Asia/Seoul')::date
  ) as seen_by_me,
  greatest(
    p.created_at,
    (select max(s.created_at) from public.sightings s where s.post_id = p.id),
    (select max(x.created_at) from public.post_photos x where x.post_id = p.id)
  ) as last_seen,
  p.more_health
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());
