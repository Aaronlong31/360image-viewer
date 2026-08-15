-- ============================================================
-- 360image-viewer 初始化迁移
-- 内容：表 + RLS + 存储桶 + 公开读策略（幂等，可重复执行）
-- ============================================================

-- 1) 全景图表
create table if not exists public.panoramas (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  image_url text not null,
  thumbnail_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) RLS：开启后默认拒绝一切访问，仅允许公开读
alter table public.panoramas enable row level security;

drop policy if exists "public read panoramas" on public.panoramas;
create policy "public read panoramas"
  on public.panoramas
  for select
  using (true);

-- 3) 存储桶（public=true：无需签名即可通过公开 URL 读取）
insert into storage.buckets (id, name, public)
values ('panoramas', 'panoramas', true)
on conflict (id) do update set public = excluded.public;

-- 4) 存储对象公开读策略
drop policy if exists "public read panorama images" on storage.objects;
create policy "public read panorama images"
  on storage.objects
  for select
  using (bucket_id = 'panoramas');
