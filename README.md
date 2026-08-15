# 360 图片查看网站

基于 **Next.js + Supabase + Photo Sphere Viewer** 的 360° 全景图浏览站。图片的 URL 存于 Supabase，前端用 [Photo Sphere Viewer](https://photo-sphere-viewer.js.org/)（WebGL）渲染，静态导出后可部署到**国内可访问的免费托管**（腾讯 EdgeOne Pages）。

## 功能

- 画廊网格展示所有全景图（数据来自 Supabase 表 `panoramas`）
- 点击卡片进入全屏沉浸式 360° 视图（支持缩放 / 全屏 / 拖拽旋转，Esc 关闭）
- 公开只读：任何访客无需登录即可浏览

## 技术栈

| 组件 | 用途 |
| --- | --- |
| Next.js 15（App Router，`output: 'export'`） | 前端框架，静态导出 |
| @supabase/supabase-js | 客户端直连 Supabase（公开只读） |
| @photo-sphere-viewer/core v5 | 360° 全景渲染 |
| Supabase Postgres + Storage | 存图片 URL + 图片文件 |

## 目录结构

```
360image-viewer/
├─ src/
│  ├─ lib/supabase.ts               # Supabase 客户端 + 类型
│  ├─ components/PanoramaViewer.tsx # 全屏 360 查看器（动态加载）
│  ├─ components/PanoramaCard.tsx   # 画廊卡片
│  └─ app/{layout.tsx, page.tsx, globals.css}
├─ supabase/migrations/0001_init.sql # 建表 + RLS + 存储桶（幂等）
├─ next.config.mjs                  # 静态导出配置
├─ .env.local                       # 本地环境变量
└─ out/                             # pnpm build 后的静态产物
```

## 快速开始（本地）

```bash
pnpm install
# 配置 .env.local（见下）
pnpm dev        # 开发模式 http://localhost:3000
pnpm build      # 构建静态产物到 out/
```

## 环境变量

在 `.env.local`（本地）或部署平台的环境变量中设置：

```env
NEXT_PUBLIC_SUPABASE_URL=https://qnjsycgdzijuubmrxzyk.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_XXXX
```

> `NEXT_PUBLIC_` 前缀的变量会被打进前端静态包。`publishable key` 是**公开密钥**，只能做受 RLS 约束的读写，可安全用于前端。**切勿**把 `service_role` / secret key 放进前端或 `NEXT_PUBLIC_*`。

## 数据库

- 表结构、RLS、存储桶 SQL 见 [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
- 表 `public.panoramas`：`id / title / description / image_url / thumbnail_url / sort_order / created_at / updated_at`
- 安全：表开启 RLS，仅允许公开读；存储桶 `panoramas` 为公开读
- 已内置两条 DJI 示例全景（8192×4096，存于 Supabase Storage 公共桶）

## 添加新图片

### 方式 A：上传到 Supabase Storage（推荐）

1. 打开 Supabase Dashboard → Storage → `panoramas` 桶 → 上传图片
2. 复制公开 URL，形如：
   `https://<ref>.supabase.co/storage/v1/object/public/panoramas/<文件名>.jpg`
3. 插入一条记录（Dashboard → SQL Editor 或 Table Editor）：

```sql
insert into public.panoramas (title, description, image_url, sort_order)
values ('我的全景', '描述', 'https://<ref>.supabase.co/storage/v1/object/public/panoramas/xxx.jpg', 3);
```

### 方式 B：使用外部图片 URL

`image_url` 直接填任意 https 图片 URL 即可（该站点需返回 `Access-Control-Allow-Origin` CORS 头，否则 WebGL 无法跨域读取贴图）。

## 部署到 EdgeOne Pages（免费、国内可访问）

EdgeOne Pages 是腾讯云边缘部署服务，自带 `*.edgeone.app` 子域名，大陆访问速度快、有免费档。

1. 把代码推到 GitHub 仓库
2. 登录 [EdgeOne Pages 控制台](https://pages.edgeone.ai/) → 新建项目 → 导入 Git 仓库
3. 构建配置：
   - 构建命令：`pnpm build`（或 `npm run build`）
   - 输出目录：`out`
4. 添加环境变量：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. 部署，获得 `xxx.edgeone.app` 访问地址

参考文档：[EdgeOne Pages 框架部署指南](https://edgeone.ai/zh/document/160427672961769472)

## 图片加载速度（可选优化）

Supabase 在大陆可访问但偏慢。正式内容若要大陆极速，可把图片放国内 CDN（腾讯云 COS / 阿里云 OSS 等），把公开 URL 存进 Supabase 即可 —— 架构天然支持，无需改代码。

## 安全说明

- 表开启 RLS，仅公开读；写操作需管理员登录（`/admin`）
- 管理员写权限基于 `app_metadata.role = 'admin'`（勿用 user_metadata 做鉴权）
- `publishable key` 属公开信息，进入前端包属预期行为；`service_role` / secret key 严禁进前端

## 交接给新的 AI 编程助手（凭据与权限）

换一个 agent 也能继续操作 Supabase，关键看它能拿到什么凭据：

| 操作 | 需要的凭据 |
| --- | --- |
| 读数据 / 调 API | publishable key（公开，见下） |
| 应用层写（上传/编辑/删图） | publishable key + 管理员邮箱密码（登录拿 JWT） |
| 建表 / 改 schema / 建用户 / 直接 SQL | DB 密码，或 Supabase MCP（OAuth 授权） |

**公开信息（可安全提交到任何地方）**

- Project Ref：`qnjsycgdzijuubmrxzyk`
- URL：`https://qnjsycgdzijuubmrxzyk.supabase.co`
- publishable key：`sb_publishable_YT7VcQKoDQUvhLSJPN2Jtg_62NFEIFE`

**私密信息（务必存密码管理器，绝不进仓库）**

- 数据库密码（DB password）
- 管理员登录邮箱 + 密码
- `service_role` / secret key

**给新 agent 连 Supabase 的推荐方式**

1. clone 本仓库，schema 见 `supabase/migrations/*.sql`
2. 只读/应用层操作：直接用 `.env.example` 里的公开值
3. 需要改数据库结构：用 [Supabase MCP](https://supabase.com/docs/guides/getting-started/mcp)（OAuth 授权，无需暴露 DB 密码），或手动提供 DB 密码
