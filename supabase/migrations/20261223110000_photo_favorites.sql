-- 관심 사진: 고양이(favorites)와 따로, 마음에 드는 사진을 한 장씩 모은다.
create table public.photo_favorites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  path text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id, path)
);
alter table public.photo_favorites enable row level security;
revoke all on public.photo_favorites from anon, authenticated;
grant select, delete on public.photo_favorites to authenticated;
grant insert (post_id, path) on public.photo_favorites to authenticated;
create policy "내 관심 사진 조회" on public.photo_favorites for select to authenticated using (user_id = (select auth.uid()));
-- 내가 볼 수 있는 글에 실제로 있는 사진만 담을 수 있다.
create policy "관심 사진 저장" on public.photo_favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.feed f where f.id = post_id and path = any (f.photo_paths)));
create policy "관심 사진 해제" on public.photo_favorites for delete to authenticated using (user_id = (select auth.uid()));
