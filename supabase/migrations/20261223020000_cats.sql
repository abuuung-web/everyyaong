-- 같은 고양이 묶기. 여러 사람이 따로 올린 글을 한 고양이로 묶고, 관심 저장은 고양이 단위로 한다.
-- 글에 다른 사람이 사진을 더하는 기능(post_photos)은 이 방식으로 바꾸면서 없앤다.

-- feed 뷰의 열을 바꾸려면 다시 만들어야 해서, 기대고 있는 것들을 먼저 내린다(아래에서 다시 만든다).
drop policy "댓글 쓰기" on public.comments;
drop policy "목격 남기기" on public.sightings;
drop policy "사진 더하기" on public.post_photos;
drop view public.comment_list;
drop view public.feed;

-- 사진 더하기 제거.
drop policy "내 글에 더해진 사진 조회" on storage.objects;
drop policy "내 글에 더해진 사진 삭제" on storage.objects;
drop table public.post_photos;
drop function public.limit_post_photos();

drop function public.reported_posts();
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

-- 고양이. 이름이나 생김새는 따로 두지 않고 묶인 글에서 읽는다.
create table public.cats (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.cats enable row level security;
revoke all on public.cats from anon, authenticated;

-- 이미 있는 글은 저마다 한 고양이로 시작한다.
alter table public.posts add column cat_id uuid;
update public.posts set cat_id = gen_random_uuid();
insert into public.cats (id, created_at) select cat_id, created_at from public.posts;
alter table public.posts alter column cat_id set not null;
alter table public.posts add constraint posts_cat_id_fkey foreign key (cat_id) references public.cats;
create index posts_cat_id_idx on public.posts (cat_id);
grant insert (cat_id), update (cat_id) on public.posts to authenticated;

-- 고양이를 고르지 않고 올리면 새 고양이가 된다.
create function public.new_cat_for_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.cat_id is null then
    insert into public.cats default values returning id into new.cat_id;
  end if;
  return new;
end $$;
create trigger posts_new_cat before insert or update of cat_id on public.posts for each row execute function public.new_cat_for_post();

-- 묶인 글이 하나도 남지 않은 고양이는 지운다. 그 고양이를 관심으로 저장한 기록도 함께 지워진다.
create function public.remove_empty_cat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cats c where c.id = old.cat_id and not exists (select 1 from public.posts p where p.cat_id = c.id);
  return null;
end $$;
create trigger posts_empty_cat after delete or update of cat_id on public.posts for each row execute function public.remove_empty_cat();
revoke execute on function public.new_cat_for_post(), public.remove_empty_cat() from public, anon, authenticated;

-- 관심 저장을 글에서 고양이로 옮긴다.
alter table public.favorites add column cat_id uuid references public.cats on delete cascade;
update public.favorites f set cat_id = p.cat_id from public.posts p where p.id = f.post_id;
alter table public.favorites drop constraint favorites_pkey;
alter table public.favorites drop column post_id;
alter table public.favorites alter column cat_id set not null;
alter table public.favorites add primary key (cat_id, user_id);
grant insert (cat_id) on public.favorites to authenticated;

create view public.feed with (security_barrier) as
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
  greatest(p.created_at, (select max(s.created_at) from public.sightings s where s.post_id = p.id)) as last_seen
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());
revoke all on public.feed from anon, authenticated;
grant select on public.feed to anon, authenticated;

create view public.comment_list with (security_barrier) as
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
  and (not r.hidden or c.user_id = (select auth.uid()));
revoke all on public.comment_list from anon, authenticated;
grant select on public.comment_list to anon, authenticated;

create policy "댓글 쓰기" on public.comments for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.feed f where f.id = post_id)
  and exists (select 1 from public.profiles n where n.user_id = (select auth.uid()))
);
create policy "목격 남기기" on public.sightings for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.feed f where f.id = post_id)
);
