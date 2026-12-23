-- 사진을 Cloudflare R2에 둘 때, 파일마다 올린 사람을 적어 둔다.
-- 올릴 주소와 삭제는 서버(app/api/photos)가 이 표를 보고 본인(또는 관리자)인지 확인한 뒤에 해 준다.
create table public.photo_files (
  path text primary key check (path ~ '^[0-9a-f-]{36}(_s)?\.jpg$'),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create index photo_files_user_id_idx on public.photo_files (user_id, created_at);
alter table public.photo_files enable row level security;
revoke all on public.photo_files from anon, authenticated;
grant select, delete on public.photo_files to authenticated;
grant insert (path) on public.photo_files to authenticated;
create policy "내 사진 파일 조회" on public.photo_files for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "사진 파일 등록" on public.photo_files for insert to authenticated with check (user_id = (select auth.uid()));
create policy "사진 파일 지우기" on public.photo_files for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- 한 사람이 하루(24시간)에 올릴 수 있는 파일 수. 작은 사진도 한 개로 센다.
create function public.limit_photo_files() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.photo_files f where f.user_id = new.user_id and f.created_at > now() - interval '1 day') >= 100 then
    raise exception 'photo_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.limit_photo_files() from public, anon, authenticated;
create trigger photo_files_limit before insert on public.photo_files for each row execute function public.limit_photo_files();
