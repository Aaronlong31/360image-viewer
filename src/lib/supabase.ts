import { createClient } from '@supabase/supabase-js';

// 全景图表结构（与 supabase/migrations 保持一致）
export interface Panorama {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  thumbnail_url: string | null;
  sort_order: number;
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  content_hash: string | null;
  created_at: string;
  updated_at: string;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('缺少 Supabase 环境变量：NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
}

// 纯客户端直连（公开只读画廊；管理员登录后自动附加用户 JWT 以获得写权限）
export const supabase = createClient(supabaseUrl, supabaseKey);
