/** @type {import('next').NextConfig} */
const nextConfig = {
  // 静态导出：产物输出到 out/，可部署到任意静态托管（含国内免费的 EdgeOne Pages）
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
