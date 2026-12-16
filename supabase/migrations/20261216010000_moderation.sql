-- 관리자, 신고(3명 이상이면 자동 숨김), 외형 분류 제안.

-- 관리자 명단은 API로 읽거나 고칠 수 없다. SQL로만 추가한다.
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 신고 -----------------------------------------------------------------

create table public.reports (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null check (reason in ('고양이 사진이 아니에요', '사람 얼굴이나 개인정보가 보여요', '불쾌하거나 폭력적이에요', '장난이나 광고예요')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index reports_user_id_idx on public.reports (user_id);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant insert (post_id, reason) on public.reports to authenticated;
create policy "신고하기" on public.reports for insert to authenticated with check (user_id = (select auth.uid()));

-- 관리자가 "문제 없음"으로 본 시각. 그 전에 들어온 신고는 세지 않는다.
alter table public.posts add column reviewed_at timestamptz;

create policy "관리자 글 조회" on public.posts for select to authenticated using ((select public.is_admin()));
create policy "관리자 글 삭제" on public.posts for delete to authenticated using ((select public.is_admin()));
create policy "관리자 사진 조회" on storage.objects for select to authenticated using (bucket_id = 'photos' and (select public.is_admin()));
create policy "관리자 사진 삭제" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (select public.is_admin()));

-- 숨긴 글은 올린 사람에게만 보인다.
drop view public.feed;
create view public.feed with (security_barrier) as
select
  p.id, p.photo_path, p.building_id, p.coat, p.cat_name, p.health, p.fed, p.caption, p.created_at,
  (select count(*)::int from public.likes l where l.post_id = p.id) as likes,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = (select auth.uid())) as liked,
  coalesce(p.user_id = (select auth.uid()), false) as mine,
  r.hidden
from public.posts p
cross join lateral (
  select count(*) >= 3 as hidden from public.reports r
  where r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
) r
where not r.hidden or p.user_id = (select auth.uid());
revoke all on public.feed from anon, authenticated;
grant select on public.feed to anon, authenticated;

create function public.reported_posts()
returns table (id uuid, photo_path text, building_id text, coat text, cat_name text, caption text, created_at timestamptz, reasons text[], hidden boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.photo_path, p.building_id, p.coat, p.cat_name, p.caption, p.created_at,
    array_agg(r.reason order by r.created_at), count(*) >= 3
  from public.posts p
  join public.reports r on r.post_id = p.id and r.created_at > coalesce(p.reviewed_at, '-infinity')
  where public.is_admin()
  group by p.id
  order by count(*) desc, p.created_at desc;
$$;

create function public.clear_reports(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.posts set reviewed_at = now() where id = target;
end $$;

-- 외형 분류 --------------------------------------------------------------

create table public.coats (
  name text primary key check (name = btrim(name) and char_length(name) between 1 and 12),
  description text not null default '' check (char_length(description) <= 60),
  official boolean not null default false,
  proposed_by uuid references auth.users on delete set null,
  created_at timestamptz not null default clock_timestamp()
);
create index coats_proposed_by_idx on public.coats (proposed_by);
insert into public.coats (name, official)
select name, true from unnest(array['치즈', '턱시도', '삼색이', '카오스', '고등어', '젖소', '올블랙', '올화이트', '치즈태비', '고등어화이트']) as name;

create table public.coat_votes (
  coat text not null references public.coats on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (coat, user_id)
);
create index coat_votes_user_id_idx on public.coat_votes (user_id);

alter table public.coats enable row level security;
alter table public.coat_votes enable row level security;
revoke all on public.coats, public.coat_votes from anon, authenticated;
grant select, delete on public.coat_votes to authenticated;
grant insert (coat) on public.coat_votes to authenticated;
create policy "내 표 조회" on public.coat_votes for select to authenticated using (user_id = (select auth.uid()));
create policy "투표하기" on public.coat_votes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "투표 취소" on public.coat_votes for delete to authenticated using (user_id = (select auth.uid()));

create view public.coat_list with (security_barrier) as
select
  c.name, c.description, c.official, c.created_at,
  (select count(*)::int from public.coat_votes v where v.coat = c.name) as votes,
  exists (select 1 from public.coat_votes v where v.coat = c.name and v.user_id = (select auth.uid())) as voted
from public.coats c;
revoke all on public.coat_list from anon, authenticated;
grant select on public.coat_list to anon, authenticated;

-- 글에는 정식 분류만 쓸 수 있다.
create function public.is_official_coat(coat text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coats c where c.name = coat and c.official);
$$;
alter table public.posts drop constraint posts_coat_check;
alter table public.posts add constraint posts_coat_fkey foreign key (coat) references public.coats (name) on update cascade;
create index posts_coat_idx on public.posts (coat);
drop policy "내 글 쓰기" on public.posts;
create policy "내 글 쓰기" on public.posts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_official_coat(coat));

-- 제안하면 본인 표가 하나 들어간다. 검토를 기다리는 제안은 한 사람당 3개까지.
create function public.propose_coat(new_name text, new_description text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.coats where proposed_by = auth.uid() and not official) >= 3 then
    raise exception 'too many proposals' using errcode = 'P0001';
  end if;
  insert into public.coats (name, description, proposed_by) values (btrim(new_name), btrim(new_description), auth.uid());
  insert into public.coat_votes (coat, user_id) values (btrim(new_name), auth.uid());
end $$;

create function public.review_coat(target text, approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if approve then
    update public.coats set official = true, created_at = clock_timestamp() where name = target and not official;
  else
    delete from public.coats where name = target and not official;
  end if;
end $$;

-- 함수 실행 권한: 기본으로 열리는 것을 닫고 필요한 만큼만 연다.
revoke execute on function public.is_admin(), public.reported_posts(), public.clear_reports(uuid),
  public.is_official_coat(text), public.propose_coat(text, text), public.review_coat(text, boolean) from public, anon, authenticated;
grant execute on function public.is_admin(), public.reported_posts(), public.clear_reports(uuid),
  public.is_official_coat(text), public.propose_coat(text, text), public.review_coat(text, boolean) to authenticated;
