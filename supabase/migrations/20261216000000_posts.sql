-- 고양이 글과 좋아요.
-- 작성자(user_id)는 본인 외에는 조회할 수 없고, 공개 조회는 feed 뷰로만 한다.

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  photo_path text not null unique check (photo_path ~ '^[0-9a-f-]{36}\.jpg$'),
  building_id text not null check (building_id ~ '^\d{1,2}-\d{1,2}$'),
  coat text not null check (coat in ('치즈', '턱시도', '삼색이', '카오스', '고등어', '젖소', '올블랙', '올화이트', '치즈태비', '고등어화이트')),
  cat_name text not null default '' check (char_length(cat_name) <= 20),
  health text not null check (health in ('건강해 보여요', '조금 걱정돼요', '다친 것 같아요')),
  fed boolean not null default false,
  caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now()
);
create index posts_created_at_idx on public.posts (created_at desc);
create index posts_user_id_idx on public.posts (user_id);

create table public.likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (post_id, user_id)
);
create index likes_user_id_idx on public.likes (user_id);

alter table public.posts enable row level security;
alter table public.likes enable row level security;

revoke all on public.posts, public.likes from anon, authenticated;
grant select, delete on public.posts to authenticated;
grant insert (photo_path, building_id, coat, cat_name, health, fed, caption) on public.posts to authenticated;
grant select, delete on public.likes to authenticated;
grant insert (post_id) on public.likes to authenticated;

create policy "내 글 조회" on public.posts for select to authenticated using (user_id = (select auth.uid()));
create policy "내 글 쓰기" on public.posts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "내 글 삭제" on public.posts for delete to authenticated using (user_id = (select auth.uid()));
create policy "내 좋아요 조회" on public.likes for select to authenticated using (user_id = (select auth.uid()));
create policy "내 좋아요 누르기" on public.likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "내 좋아요 취소" on public.likes for delete to authenticated using (user_id = (select auth.uid()));

-- 소유자 권한으로 실행되는 뷰. user_id 대신 mine, liked만 내보낸다.
create view public.feed with (security_barrier) as
select
  p.id, p.photo_path, p.building_id, p.coat, p.cat_name, p.health, p.fed, p.caption, p.created_at,
  (select count(*)::int from public.likes l where l.post_id = p.id) as likes,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = (select auth.uid())) as liked,
  coalesce(p.user_id = (select auth.uid()), false) as mine
from public.posts p;

revoke all on public.feed from anon, authenticated;
grant select on public.feed to anon, authenticated;

-- 사진: 누구나 보고, 로그인한 사람이 올리고, 올린 사람만 지운다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg']);

create policy "사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and name ~ '^[0-9a-f-]{36}\.jpg$');
create policy "내 사진 조회" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and owner_id = (select auth.uid())::text);
create policy "내 사진 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and owner_id = (select auth.uid())::text);
