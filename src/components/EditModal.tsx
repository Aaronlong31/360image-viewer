'use client';

import { useState } from 'react';
import { supabase, type Panorama } from '@/lib/supabase';
import { formatCoord } from '@/lib/geo';

export default function EditModal({
  panorama,
  onClose,
  onSaved,
}: {
  panorama: Panorama;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(panorama.title);
  const [description, setDescription] = useState(panorama.description ?? '');
  const [removeLocation, setRemoveLocation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const location =
    panorama.location_name ??
    (panorama.latitude != null && panorama.longitude != null
      ? formatCoord(panorama.latitude, panorama.longitude)
      : null);
  const hasLocation = location != null;

  const save = async () => {
    setSaving(true);
    setError('');
    const updates: Record<string, unknown> = {
      title: title.trim() || '未命名',
      description: description.trim() || null,
    };
    if (removeLocation) {
      updates.latitude = null;
      updates.longitude = null;
      updates.location_name = null;
    }
    const { error } = await supabase
      .from('panoramas')
      .update(updates)
      .eq('id', panorama.id);
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    onSaved();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel modal-narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>编辑图片</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

        <div
          className="edit-preview"
          style={{ backgroundImage: `url(${panorama.thumbnail_url || panorama.image_url})` }}
        />

        <div className="modal-body">
          <label className="field-label">
            标题
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field-label">
            描述
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="（可选）"
            />
          </label>

          {hasLocation ? (
            <div className="location-box">
              <div className="existing-meta">📍 {location}</div>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={removeLocation}
                  onChange={(e) => setRemoveLocation(e.target.checked)}
                />
                去除地理位置（保存后不再展示地址与坐标）
              </label>
            </div>
          ) : (
            <div className="existing-meta">无位置信息</div>
          )}

          {error && <p className="auth-error">{error}</p>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}
