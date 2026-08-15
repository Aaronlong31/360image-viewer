-- ============================================================
-- 0003: 缩略图 + 重复图片判断 + 具体地址展示
-- 1) content_hash：图片内容 SHA-256（重复判断）
-- 2) location_name：反查出的具体地址文本
-- ============================================================

alter table public.panoramas
  add column if not exists content_hash text,
  add column if not exists location_name text;

-- 唯一索引防重复（NULL 不冲突，允许历史数据为 NULL）
create unique index if not exists panoramas_content_hash_key
  on public.panoramas (content_hash);
