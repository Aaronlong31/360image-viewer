'use client';

import { useEffect, useRef } from 'react';
import '@photo-sphere-viewer/core/index.css';
import type { Viewer as PSVViewer } from '@photo-sphere-viewer/core';
import type { Panorama } from '@/lib/supabase';
import { formatCoord, mapUrl } from '@/lib/geo';

export default function PanoramaViewer({
  panorama,
  onClose,
}: {
  panorama: Panorama;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PSVViewer | null>(null);

  const location =
    panorama.location_name ??
    (panorama.latitude != null && panorama.longitude != null
      ? formatCoord(panorama.latitude, panorama.longitude)
      : null);
  const hasCoord = panorama.latitude != null && panorama.longitude != null;

  useEffect(() => {
    let cancelled = false;
    let viewer: PSVViewer | null = null;

    (async () => {
      // 运行时动态加载，确保只在浏览器执行（静态导出 + 避免 SSR 触碰 WebGL）
      const { Viewer } = await import('@photo-sphere-viewer/core');
      if (cancelled || !containerRef.current) return;

      viewer = new Viewer({
        container: containerRef.current,
        panorama: panorama.image_url,
        navbar: ['zoom', 'fullscreen', 'caption'],
        caption: panorama.title,
        defaultZoomLvl: 0,
        loadingTxt: '加载中…',
      });
      viewerRef.current = viewer;
    })();

    return () => {
      cancelled = true;
      if (viewerRef.current) {
        try {
          viewerRef.current.destroy();
        } catch {
          // 忽略销毁阶段的异常
        }
        viewerRef.current = null;
      }
    };
  }, [panorama]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="viewer-overlay">
      <button type="button" className="viewer-close" onClick={onClose} aria-label="关闭">
        ×
      </button>
      {location &&
        (hasCoord ? (
          <a
            className="viewer-coord"
            href={mapUrl(panorama.latitude!, panorama.longitude!)}
            target="_blank"
            rel="noreferrer"
            title="在地图中查看"
          >
            📍 {location}
          </a>
        ) : (
          <span className="viewer-coord">📍 {location}</span>
        ))}
      <div ref={containerRef} className="viewer-container" />
    </div>
  );
}
