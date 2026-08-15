'use client';

import { useCallback, useRef, useState } from 'react';
import exifr from 'exifr';
import piexif from 'piexifjs';
import { supabase } from '@/lib/supabase';
import { formatCoord, reverseGeocode } from '@/lib/geo';

type ItemStatus = 'pending' | 'uploading' | 'done' | 'error';

interface PendingItem {
  key: string;
  file: File;
  title: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  locationName: string | null;
  contentHash: string;
  duplicate: boolean;
  previewUrl: string;
  status: ItemStatus;
  error?: string;
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function dataURLToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(',');
  const mime = meta.match(/data:(.*?);/)?.[1] || 'image/jpeg';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^\w.\-]+/g, '-')
    .replace(/-+/g, '-')
    .toLowerCase();
}

function uniqueFilename(file: File): string {
  const ts = Date.now();
  const rand = Math.random().toString(36).slice(2, 7);
  return `${ts}-${rand}-${sanitizeFilename(file.name)}`;
}

async function contentHash(file: File): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `fallback:${file.name}:${file.size}:${file.lastModified}`;
}

function generateThumbnail(file: File, maxWidth = 800): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('无法创建画布'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('缩略图生成失败'))),
          'image/jpeg',
          0.7,
        );
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e as Error);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片加载失败'));
    };
    img.src = url;
  });
}

export default function UploadModal({
  existingHashes,
  onClose,
  onUploaded,
}: {
  existingHashes: Set<string>;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [stripGps, setStripGps] = useState(false);
  const [items, setItems] = useState<PendingItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onFilesSelected = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const list: PendingItem[] = [];
      const seen = new Set<string>(existingHashes);
      for (const file of Array.from(files)) {
        let latitude: number | null = null;
        let longitude: number | null = null;
        let locationName: string | null = null;
        try {
          const gps = await exifr.gps(file);
          if (gps && typeof gps.latitude === 'number' && typeof gps.longitude === 'number') {
            latitude = gps.latitude;
            longitude = gps.longitude;
            locationName = await reverseGeocode(latitude, longitude);
          }
        } catch {
          // 忽略 GPS 读取失败
        }

        const hash = await contentHash(file);
        const duplicate = seen.has(hash);
        seen.add(hash);

        list.push({
          key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          title: file.name.replace(/\.[^.]+$/, ''),
          description: '',
          latitude,
          longitude,
          locationName,
          contentHash: hash,
          duplicate,
          previewUrl: URL.createObjectURL(file),
          status: 'pending',
        });
      }
      setItems((prev) => [...prev, ...list]);
    },
    [existingHashes],
  );

  const updateItem = useCallback((key: string, patch: Partial<PendingItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((it) => it.key !== key);
    });
  }, []);

  const uploadAll = useCallback(async () => {
    if (items.length === 0) return;
    setUploading(true);
    for (const item of items) {
      if (item.status === 'done' || item.duplicate) continue;
      updateItem(item.key, { status: 'uploading', error: undefined });
      try {
        let blob: Blob = item.file;
        if (stripGps && item.file.type === 'image/jpeg') {
          blob = dataURLToBlob(piexif.remove(await readAsDataURL(item.file)));
        }

        const filename = uniqueFilename(item.file);
        const thumbPath = `thumbnails/${filename.replace(/\.[^.]+$/, '')}.jpg`;

        const { error: upErr } = await supabase.storage
          .from('panoramas')
          .upload(filename, blob, { contentType: item.file.type, upsert: false });
        if (upErr) throw upErr;

        const thumb = await generateThumbnail(item.file);
        const { error: thumbErr } = await supabase.storage
          .from('panoramas')
          .upload(thumbPath, thumb, { contentType: 'image/jpeg', upsert: false });
        if (thumbErr) throw thumbErr;

        const imageUrl = supabase.storage.from('panoramas').getPublicUrl(filename).data.publicUrl;
        const thumbUrl = supabase.storage.from('panoramas').getPublicUrl(thumbPath).data.publicUrl;

        const { error: insErr } = await supabase.from('panoramas').insert({
          title: item.title.trim() || item.file.name,
          description: item.description.trim() || null,
          image_url: imageUrl,
          thumbnail_url: thumbUrl,
          latitude: stripGps ? null : item.latitude,
          longitude: stripGps ? null : item.longitude,
          location_name: stripGps ? null : item.locationName,
          content_hash: item.contentHash,
        });
        if (insErr) {
          if (insErr.code === '23505' || /duplicate/i.test(insErr.message)) {
            updateItem(item.key, { status: 'error', error: '重复图片：该图片已存在，已跳过' });
            continue;
          }
          throw insErr;
        }

        updateItem(item.key, { status: 'done' });
      } catch (e) {
        updateItem(item.key, { status: 'error', error: (e as Error).message });
      }
    }
    setUploading(false);
    onUploaded();
  }, [items, stripGps, updateItem, onUploaded]);

  const pendingCount = items.filter((i) => i.status !== 'done' && !i.duplicate).length;
  const duplicateCount = items.filter((i) => i.duplicate).length;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>添加图片</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

        <div className="upload-toolbar">
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
            选择图片（可多选）
          </button>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={stripGps}
              onChange={(e) => setStripGps(e.target.checked)}
            />
            抹除位置信息（EXIF GPS）
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={uploadAll}
            disabled={uploading || pendingCount === 0}
          >
            {uploading ? '上传中…' : `上传全部（${pendingCount}）`}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            onFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />

        {items.length === 0 && <p className="hint">尚未选择图片。</p>}
        {duplicateCount > 0 && (
          <p className="hint warn">检测到 {duplicateCount} 张重复图片，已自动跳过。</p>
        )}

        <div className="upload-list">
          {items.map((it) => (
            <div
              key={it.key}
              className={`upload-item status-${it.status}${it.duplicate ? ' is-duplicate' : ''}`}
            >
              <div className="upload-preview" style={{ backgroundImage: `url(${it.previewUrl})` }} />
              <div className="upload-fields">
                <input
                  type="text"
                  placeholder="标题"
                  value={it.title}
                  onChange={(e) => updateItem(it.key, { title: e.target.value })}
                  disabled={it.duplicate || it.status === 'uploading' || it.status === 'done'}
                />
                <input
                  type="text"
                  placeholder="描述（可选）"
                  value={it.description}
                  onChange={(e) => updateItem(it.key, { description: e.target.value })}
                  disabled={it.duplicate || it.status === 'uploading' || it.status === 'done'}
                />
                <div className="upload-meta">
                  {it.duplicate ? (
                    <span className="gps warn">⚠️ 重复图片（已跳过）</span>
                  ) : !stripGps && it.locationName ? (
                    <span className="gps">📍 {it.locationName}</span>
                  ) : !stripGps && it.latitude != null && it.longitude != null ? (
                    <span className="gps">📍 {formatCoord(it.latitude, it.longitude)}</span>
                  ) : (
                    <span className="gps muted">无位置信息</span>
                  )}
                  <span className={`status-tag tag-${it.status}`}>
                    {it.status === 'pending' && '待上传'}
                    {it.status === 'uploading' && '上传中…'}
                    {it.status === 'done' && '完成'}
                    {it.status === 'error' && '失败'}
                  </span>
                  {it.status !== 'uploading' && (
                    <button type="button" className="remove" onClick={() => removeItem(it.key)}>
                      移除
                    </button>
                  )}
                </div>
                {it.error && <p className="upload-error">{it.error}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
