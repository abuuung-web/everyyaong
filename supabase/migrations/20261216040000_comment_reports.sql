-- 댓글 신고. 글과 같이 3명 이상이 신고하면 쓴 사람에게만 보인다.

create table public.comment_reports (
  comment_id uuid not null references public.comments on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null check (reason in ('욕설이나 비방이에요', '개인정보가 들어 있어요', '불쾌하거나 폭력적이에요', '장난이나 광고예요')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index comment_reports_user_id_idx on public.comment_reports (user_id);
alter table public.comment_reports enable row level security;
revoke all on public.comment_reports from anon, authenticated;
grant insert (comment_id, reason) on public.comment_reports to authenticated;
create policy "댓글 신고하기" on public.comment_reports for insert to authenticated with check (user_id = (select auth.uid()));

-- 관리자가 "문제 없음"으로 본 시각. 그 전에 들어온 신고는 세지 않는다.
alter table public.comments add column reviewed_at timestamptz;

create or replace view public.comment_list with (security_barrier) as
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

-- 댓글 수에서 숨긴 댓글을 뺀다.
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
  (select f.name from public.profiles f where f.user_id = p.user_id) as author
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());

create function public.reported_comments()
returns table (id uuid, body text, author text, created_at timestamptz, reasons text[], hidden boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.body, (select f.name from public.profiles f where f.user_id = c.user_id), c.created_at,
    array_agg(r.reason order by r.created_at), count(*) >= 3
  from public.comments c
  join public.comment_reports r on r.comment_id = c.id and r.created_at > coalesce(c.reviewed_at, '-infinity')
  where public.is_admin()
  group by c.id
  order by count(*) desc, c.created_at desc;
$$;

create function public.clear_comment_reports(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.comments set reviewed_at = now() where id = target;
end $$;

revoke execute on function public.reported_comments(), public.clear_comment_reports(uuid) from public, anon, authenticated;
grant execute on function public.reported_comments(), public.clear_comment_reports(uuid) to authenticated;
