-- 사진 여러 장, 해시태그, 관심 고양이, 댓글.

drop view public.feed;
drop function public.reported_posts();

-- 사진은 5장까지. 첫 장이 대표 사진이다.
alter table public.posts add column photo_paths text[];
update public.posts set photo_paths = array[photo_path];
alter table public.posts alter column photo_paths set not null;
alter table public.posts drop column photo_path;
alter table public.posts add constraint posts_photo_paths_check check (
  array_position(photo_paths, null) is null
  and array_to_string(photo_paths, ',') ~ '^[0-9a-f-]{36}\.jpg(,[0-9a-f-]{36}\.jpg){0,4}$'
  -- 쉼표가 든 값 하나가 두 개처럼 통과하지 않게 한다.
  and cardinality(photo_paths) = cardinality(string_to_array(array_to_string(photo_paths, ','), ','))
);

-- 태그는 # 없이 저장한다. 10개까지, 하나에 20자까지.
alter table public.posts add column tags text[] not null default '{}';
alter table public.posts add constraint posts_tags_check check (
  tags = '{}' or (
    array_position(tags, null) is null
    and array_to_string(tags, ',') ~ '^[^[:space:]#,]{1,20}(,[^[:space:]#,]{1,20}){0,9}$'
    and cardinality(tags) = cardinality(string_to_array(array_to_string(tags, ','), ','))
  )
);
grant insert (photo_paths, tags) on public.posts to authenticated;

create table public.favorites (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (post_id, user_id)
);
create index favorites_user_id_idx on public.favorites (user_id);
alter table public.favorites enable row level security;
revoke all on public.favorites from anon, authenticated;
grant select, delete on public.favorites to authenticated;
grant insert (post_id) on public.favorites to authenticated;
create policy "내 관심 조회" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "관심 저장" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "관심 해제" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (body = btrim(body) and char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);
create index comments_post_id_idx on public.comments (post_id, created_at);
create index comments_user_id_idx on public.comments (user_id);
alter table public.comments enable row level security;
revoke all on public.comments from anon, authenticated;

create view public.feed with (security_barrier) as
select
  p.id, p.photo_paths, p.building_id, p.coat, p.cat_name, p.health, p.fed, p.caption, p.tags, p.created_at,
  (select count(*)::int from public.likes l where l.post_id = p.id) as likes,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = (select auth.uid())) as liked,
  exists (select 1 from public.favorites v where v.post_id = p.id and v.user_id = (select auth.uid())) as favorited,
  (select count(*)::int from public.comments c where c.post_id = p.id) as comments,
  coalesce(p.user_id = (select auth.uid()), false) as mine,
  r.hidden,
  (select f.name from public.profiles f where f.user_id = p.user_id) as author
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());
revoke all on public.feed from anon, authenticated;
grant select on public.feed to anon, authenticated;

-- 댓글은 볼 수 있는 글에만, 공개 이름을 정한 뒤에 쓸 수 있다. 쓴 사람과 관리자가 지운다.
grant select, delete on public.comments to authenticated;
grant insert (post_id, body) on public.comments to authenticated;
create policy "내 댓글 조회" on public.comments for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "댓글 쓰기" on public.comments for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.feed f where f.id = post_id)
  and exists (select 1 from public.profiles n where n.user_id = (select auth.uid()))
);
create policy "댓글 삭제" on public.comments for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create view public.comment_list with (security_barrier) as
select
  c.id, c.post_id, c.body, c.created_at,
  (select f.name from public.profiles f where f.user_id = c.user_id) as author,
  coalesce(c.user_id = (select auth.uid()), false) as mine
from public.comments c
where exists (select 1 from public.feed f where f.id = c.post_id);
revoke all on public.comment_list from anon, authenticated;
grant select on public.comment_list to anon, authenticated;

create function public.reported_posts()
returns table (id uuid, photo_paths text[], building_id text, coat text, cat_name text, caption text, created_at timestamptz, reasons text[], hidden boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.photo_paths, p.building_id, p.coat, p.cat_name, p.caption, p.created_at,
    array_agg(r.reason order by r.created_at), count(*) >= 3
  from public.posts p
  join public.reports r on r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
  where public.is_admin()
  group by p.id
  order by count(*) desc, p.created_at desc;
$$;
revoke execute on function public.reported_posts() from public, anon, authenticated;
grant execute on function public.reported_posts() to authenticated;
