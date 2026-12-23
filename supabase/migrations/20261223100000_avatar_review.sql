-- 관리자가 프로필 사진을 훑어보고 부적절한 것을 뺄 수 있게 한다.
-- 사람은 글의 author_key와 같은 열쇠(md5)로 가리킨다. 회원 번호는 내보내지 않는다.
create function public.profile_photos()
returns table (key text, name text, avatar_path text)
language sql stable security definer set search_path = '' as $$
  select md5(f.user_id::text), f.name, f.avatar_path
  from public.profiles f
  where f.avatar_path is not null and public.is_admin()
  order by f.name;
$$;
revoke execute on function public.profile_photos() from public, anon, authenticated;
grant execute on function public.profile_photos() to authenticated;

-- 프로필 사진을 빼고, 지울 파일 이름을 돌려준다. 그 사람은 기본 그림으로 돌아간다.
create function public.remove_avatar(target text) returns text
language plpgsql security definer set search_path = '' as $$
declare path text;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  select f.avatar_path into path from public.profiles f where md5(f.user_id::text) = target;
  update public.profiles f set avatar_path = null where md5(f.user_id::text) = target;
  return path;
end $$;
revoke execute on function public.remove_avatar(text) from public, anon, authenticated;
grant execute on function public.remove_avatar(text) to authenticated;
