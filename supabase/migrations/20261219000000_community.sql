-- 커뮤니티: 모두가 함께 쓰는 실시간 대화방과 관리자가 쓰는 공지.

-- 대화방 메시지. 글, 사진, 또는 둘 다 보낼 수 있다.
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null default '' check (body = btrim(body) and char_length(body) <= 500),
  photo_path text unique check (photo_path ~ '^[0-9a-f-]{36}\.jpg$'),
  -- 관리자가 "문제 없음"으로 본 시각. 그 전에 들어온 신고는 세지 않는다.
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (body <> '' or photo_path is not null)
);
create index chat_messages_created_at_idx on public.chat_messages (created_at desc);
create index chat_messages_user_id_idx on public.chat_messages (user_id);
alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from anon, authenticated;

-- 실시간 알림은 이 표를 읽을 수 있는 사람에게만 간다. 알림에는 id와 시각만 담기고,
-- 내용은 chat_list 뷰로 다시 읽는다. 누가 썼는지(user_id)는 계속 공개하지 않는다.
grant select (id, created_at) on public.chat_messages to anon, authenticated;
create policy "대화 알림 받기" on public.chat_messages for select to anon, authenticated using (true);

-- 공개 이름을 정한 뒤에 보낼 수 있다. 쓴 사람과 관리자가 지운다.
grant insert (body, photo_path) on public.chat_messages to authenticated;
grant delete on public.chat_messages to authenticated;
create policy "대화 보내기" on public.chat_messages for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.profiles n where n.user_id = (select auth.uid()))
);
create policy "대화 지우기" on public.chat_messages for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- 대화 신고. 댓글과 같이 3명 이상이 신고하면 보낸 사람에게만 보인다.
create table public.chat_reports (
  message_id uuid not null references public.chat_messages on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null check (reason in ('욕설이나 비방이에요', '개인정보가 들어 있어요', '불쾌하거나 폭력적이에요', '장난이나 광고예요')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index chat_reports_user_id_idx on public.chat_reports (user_id);
alter table public.chat_reports enable row level security;
revoke all on public.chat_reports from anon, authenticated;
grant insert (message_id, reason) on public.chat_reports to authenticated;
create policy "대화 신고하기" on public.chat_reports for insert to authenticated with check (user_id = (select auth.uid()));

create view public.chat_list with (security_barrier) as
select
  m.id, m.body, m.photo_path, m.created_at,
  (select f.name from public.profiles f where f.user_id = m.user_id) as author,
  coalesce(m.user_id = (select auth.uid()), false) as mine,
  r.hidden
from public.chat_messages m
cross join lateral (
  select count(*) >= 3 as hidden from public.chat_reports r
  where r.message_id = m.id and r.created_at > coalesce(m.reviewed_at, '-infinity')
) r
where not r.hidden or m.user_id = (select auth.uid());
revoke all on public.chat_list from anon, authenticated;
grant select on public.chat_list to anon, authenticated;

alter publication supabase_realtime add table public.chat_messages;

create function public.reported_chats()
returns table (id uuid, body text, photo_path text, author text, created_at timestamptz, reasons text[], hidden boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.body, m.photo_path, (select f.name from public.profiles f where f.user_id = m.user_id), m.created_at,
    array_agg(r.reason order by r.created_at), count(*) >= 3
  from public.chat_messages m
  join public.chat_reports r on r.message_id = m.id and r.created_at > coalesce(m.reviewed_at, '-infinity')
  where public.is_admin()
  group by m.id
  order by count(*) desc, m.created_at desc;
$$;

create function public.clear_chat_reports(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.chat_messages set reviewed_at = now() where id = target;
end $$;

revoke execute on function public.reported_chats(), public.clear_chat_reports(uuid) from public, anon, authenticated;
grant execute on function public.reported_chats(), public.clear_chat_reports(uuid) to authenticated;

-- 공지. 누구나 읽고, 관리자만 쓰고 고치고 지운다. 쓴 관리자가 탈퇴해도 공지는 남는다.
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (title = btrim(title) and char_length(title) between 1 and 60),
  body text not null check (body = btrim(body) and char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index notices_created_at_idx on public.notices (created_at desc);
alter table public.notices enable row level security;
revoke all on public.notices from anon, authenticated;
grant select (id, title, body, created_at) on public.notices to anon, authenticated;
grant insert (title, body), update (title, body), delete on public.notices to authenticated;
create policy "공지 읽기" on public.notices for select to anon, authenticated using (true);
create policy "공지 쓰기" on public.notices for insert to authenticated with check ((select public.is_admin()));
create policy "공지 고치기" on public.notices for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "공지 지우기" on public.notices for delete to authenticated using ((select public.is_admin()));
