-- 이미 올린 글을 전에 올라온 고양이와 묶는다. 글쓴이와 관리자가 할 수 있다.
create function public.link_post(target uuid, cat uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.posts p where p.id = target and (p.user_id = auth.uid() or public.is_admin())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.posts set cat_id = cat where id = target;
end $$;
revoke execute on function public.link_post(uuid, uuid) from public, anon, authenticated;
grant execute on function public.link_post(uuid, uuid) to authenticated;
