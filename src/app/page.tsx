'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, type Panorama } from '@/lib/supabase';
import PanoramaCard from '@/components/PanoramaCard';
import PanoramaViewer from '@/components/PanoramaViewer';

function getIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('id');
}

export default function Home() {
  const [panoramas, setPanoramas] = useState<Panorama[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<Panorama | null>(null);

  // 1) 拉取数据
  useEffect(() => {
    let cancelled = false;
    supabase
      .from('panoramas')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        else setPanoramas(data ?? []);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) 由 URL 同步当前打开的图
  const syncFromUrl = useCallback(() => {
    const id = getIdFromUrl();
    setActive(id ? (panoramas.find((p) => p.id === id) ?? null) : null);
  }, [panoramas]);

  // 3) 打开：写入 URL（?id=xxx），便于分享
  const openPanorama = useCallback((p: Panorama) => {
    const url = new URL(window.location.href);
    url.searchParams.set('id', p.id);
    window.history.pushState(null, '', `${url.pathname}?${url.searchParams.toString()}`);
    setActive(p);
  }, []);

  // 4) 关闭：移除 URL 中的 id
  const closePanorama = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('id');
    const qs = url.searchParams.toString();
    window.history.pushState(null, '', url.pathname + (qs ? `?${qs}` : ''));
    setActive(null);
  }, []);

  // 5) 数据就绪后，按 URL 恢复一次（支持直接打开分享链接）
  useEffect(() => {
    if (!loading) syncFromUrl();
  }, [loading, syncFromUrl]);

  // 6) 前进/后退时同步
  useEffect(() => {
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [syncFromUrl]);

  // 7) 动态标题
  useEffect(() => {
    document.title = active ? `${active.title} · 360° 全景图` : '360° 全景图浏览';
  }, [active]);

  return (
    <main className="app">
      <header className="header">
        <h1>360° 全景图</h1>
        <p>点击缩略图进入沉浸式全景视图</p>
      </header>

      {loading && <p className="hint">加载中…</p>}
      {error && <p className="hint error">加载失败：{error}</p>}
      {!loading && !error && panoramas.length === 0 && (
        <p className="hint">暂无图片，请在 Supabase 的 panoramas 表中添加。</p>
      )}

      <div className="grid">
        {panoramas.map((p) => (
          <PanoramaCard key={p.id} panorama={p} onClick={() => openPanorama(p)} />
        ))}
      </div>

      {active && <PanoramaViewer panorama={active} onClose={closePanorama} />}
    </main>
  );
}
