-- 함께 쌓는 기록: 오늘 봤어요, 다른 사람이 더하는 사진, 상태와 외모 특징, 외형 순서.

-- 상태 추가.
alter table public.posts drop constraint posts_health_check;
alter table public.posts add constraint posts_health_check check (
  health in ('건강해 보여요', '조금 걱정돼요', '다친 것 같아요', '임신한 것 같아요', '감기 걸린 것 같아요', '눈곱이 끼었어요', '잘 모르겠어요')
);

-- 외모 특징. 고를 수 있는 값은 앱이 정한다(lib/data.ts의 TRAITS).
alter table public.posts add column traits text[] not null default '{}';
alter table public.posts add constraint posts_traits_check check (
  array_position(traits, null) is null and cardinality(traits) <= 10 and char_length(array_to_string(traits, '')) <= 200
);
grant insert (traits), update (traits) on public.posts to authenticated;

-- 외형을 정한 순서로 보여 준다. 목록은 만든 시각 순서라서 그 시각을 순서대로 다시 적는다.
-- 나중에 정식 분류가 되는 외형은 그 뒤에 붙는다.
update public.coats c set created_at = '2026-01-01'::timestamptz + o.n * interval '1 second'
from unnest(array['올블랙', '올화이트', '삼색이', '카오스', '턱시도', '젖소', '치즈', '치즈화이트', '고등어', '고등어화이트']) with ordinality as o (name, n)
where c.name = o.name;

-- 오늘 봤어요. 한 사람이 한 고양이에 하루 한 번 남긴다. 날짜는 한국 시간으로 센다.
create table public.sightings (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  seen_on date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, seen_on)
);
create index sightings_user_id_idx on public.sightings (user_id);
alter table public.sightings enable row level security;
revoke all on public.sightings from anon, authenticated;
grant select, delete on public.sightings to authenticated;
grant insert (post_id) on public.sightings to authenticated;
create policy "내 목격 조회" on public.sightings for select to authenticated using (user_id = (select auth.uid()));
create policy "목격 남기기" on public.sightings for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.feed f where f.id = post_id)
);
create policy "목격 취소" on public.sightings for delete to authenticated using (user_id = (select auth.uid()));

-- 다른 사람이 같은 고양이 글에 더하는 사진. 글마다 20장까지.
-- 올린 사람, 글쓴이, 관리자가 지울 수 있다.
create table public.post_photos (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  photo_path text not null unique check (photo_path ~ '^[0-9a-f-]{36}\.jpg$'),
  created_at timestamptz not null default now()
);
create index post_photos_post_id_idx on public.post_photos (post_id, created_at);
create index post_photos_user_id_idx on public.post_photos (user_id);
alter table public.post_photos enable row level security;
revoke all on public.post_photos from anon, authenticated;
grant select, delete on public.post_photos to authenticated;
grant insert (post_id, photo_path) on public.post_photos to authenticated;

-- 지우려면 볼 수 있어야 하므로 조회와 삭제의 조건이 같다. 공개 조회는 feed 뷰로만 한다.
create policy "더한 사진 조회" on public.post_photos for select to authenticated using (
  user_id = (select auth.uid()) or (select public.is_admin())
  or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
);
create policy "더한 사진 삭제" on public.post_photos for delete to authenticated using (
  user_id = (select auth.uid()) or (select public.is_admin())
  or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
);
create policy "사진 더하기" on public.post_photos for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.feed f where f.id = post_id)
  and exists (select 1 from public.profiles n where n.user_id = (select auth.uid()))
);

create function public.limit_post_photos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.post_photos x where x.post_id = new.post_id) >= 20 then
    raise exception 'too many photos' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.limit_post_photos() from public, anon, authenticated;
create trigger post_photos_limit before insert on public.post_photos for each row execute function public.limit_post_photos();

-- 글쓴이는 자기 글에 더해진 사진 파일도 지울 수 있다(글을 지우거나 탈퇴할 때).
create policy "내 글에 더해진 사진 조회" on storage.objects for select to authenticated using (
  bucket_id = 'photos' and exists (
    select 1 from public.post_photos x join public.posts p on p.id = x.post_id
    where x.photo_path = name and p.user_id = (select auth.uid())
  )
);
create policy "내 글에 더해진 사진 삭제" on storage.objects for delete to authenticated using (
  bucket_id = 'photos' and exists (
    select 1 from public.post_photos x join public.posts p on p.id = x.post_id
    where x.photo_path = name and p.user_id = (select auth.uid())
  )
);

-- 글 목록에 외모 특징, 더한 사진, 목격 소식을 붙인다.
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
  -- 글을 올린 것, 사진을 더한 것도 본 것으로 친다.
  greatest(
    p.created_at,
    (select max(s.created_at) from public.sightings s where s.post_id = p.id),
    (select max(x.created_at) from public.post_photos x where x.post_id = p.id)
  ) as last_seen
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());

-- 신고 확인 화면에서 더한 사진도 보고 한 장씩 지울 수 있게 한다.
drop function public.reported_posts();
create function public.reported_posts()
returns table (id uuid, photo_paths text[], added jsonb, building_id text, coat text, cat_name text, caption text, created_at timestamptz, reasons text[], hidden boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.photo_paths,
    (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'path', x.photo_path) order by x.created_at), '[]'::jsonb) from public.post_photos x where x.post_id = p.id),
    p.building_id, p.coat, p.cat_name, p.caption, p.created_at,
    array_agg(r.reason order by r.created_at), count(*) >= 3
  from public.posts p
  join public.reports r on r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
  where public.is_admin()
  group by p.id
  order by count(*) desc, p.created_at desc;
$$;
revoke execute on function public.reported_posts() from public, anon, authenticated;
grant execute on function public.reported_posts() to authenticated;
