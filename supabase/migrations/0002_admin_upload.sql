-- ============================================================
-- 0002: 管理员上传 + GPS 坐标展示
-- 1) GPS 坐标列  2) 管理员写权限  3) 存储管理员策略
-- ============================================================

-- 1) GPS 坐标列
alter table public.panoramas
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

-- 2) 管理员写权限（基于 app_metadata.role = 'admin'，勿用 user_metadata）
drop policy if exists "admin manage panoramas" on public.panoramas;
create policy "admin manage panoramas"
  on public.panoramas
  for all
  using (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
  with check (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

-- 3) 存储：管理员上传 / 覆盖 / 删除（bucket = panoramas）
drop policy if exists "admin upload panorama images" on storage.objects;
create policy "admin upload panorama images"
  on storage.objects
  for insert
  with check (bucket_id = 'panoramas' and auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

drop policy if exists "admin update panorama images" on storage.objects;
create policy "admin update panorama images"
  on storage.objects
  for update
  using (bucket_id = 'panoramas' and auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
  with check (bucket_id = 'panoramas' and auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

drop policy if exists "admin delete panorama images" on storage.objects;
create policy "admin delete panorama images"
  on storage.objects
  for delete
  using (bucket_id = 'panoramas' and auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');
