import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '360° 全景图浏览',
  description: '360° 全景图片查看网站',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
