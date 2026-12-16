-- 글에 표시할 공개 이름. 계정 식별자(user_id)는 계속 공개하지 않는다.
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 12)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (name), update (name) on public.profiles to authenticated;
create policy "내 이름 조회" on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "내 이름 만들기" on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy "내 이름 바꾸기" on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace view public.feed with (security_barrier) as
select
  p.id, p.photo_path, p.building_id, p.coat, p.cat_name, p.health, p.fed, p.caption, p.created_at,
  (select count(*)::int from public.likes l where l.post_id = p.id) as likes,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = (select auth.uid())) as liked,
  coalesce(p.user_id = (select auth.uid()), false) as mine,
  r.hidden,
  (select f.name from public.profiles f where f.user_id = p.user_id) as author
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());

-- 확인하지 않은 고양이를 건강하다고 기록하지 않도록 선택지를 더한다.
alter table public.posts drop constraint posts_health_check;
alter table public.posts add constraint posts_health_check check (health in ('건강해 보여요', '조금 걱정돼요', '다친 것 같아요', '잘 모르겠어요'));
