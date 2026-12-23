-- 잘못 묶인 글을 묶음에서 뺀다. 글쓴이와 관리자가 할 수 있고, 뺀 글은 새 고양이가 된다.
create function public.unlink_post(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.posts p where p.id = target and (p.user_id = auth.uid() or public.is_admin())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- 고양이를 비우면 posts_new_cat 트리거가 새 고양이를 만들어 붙인다.
  update public.posts set cat_id = null where id = target;
end $$;
revoke execute on function public.unlink_post(uuid) from public, anon, authenticated;
grant execute on function public.unlink_post(uuid) to authenticated;
