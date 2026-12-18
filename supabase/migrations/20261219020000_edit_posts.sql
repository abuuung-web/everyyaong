-- 내 글 고치기. 사진은 그대로 두고 나머지 내용만 고칠 수 있다.
grant update (building_id, coat, cat_name, health, fed, caption, tags) on public.posts to authenticated;
create policy "내 글 고치기" on public.posts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_official_coat(coat));
