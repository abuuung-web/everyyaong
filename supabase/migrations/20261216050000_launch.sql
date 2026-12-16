-- 지도와 목록에는 작은 사진(_s.jpg)을 쓴다.
drop policy "사진 올리기" on storage.objects;
create policy "사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and name ~ '^[0-9a-f-]{36}(_s)?\.jpg$');

-- 회원 탈퇴. 계정을 지우면 글, 댓글, 좋아요, 관심, 신고, 이름이 함께 지워진다. 사진 파일은 앱이 먼저 지운다.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
