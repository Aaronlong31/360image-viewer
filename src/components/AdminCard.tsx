'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Panorama } from '@/lib/supabase';

export default function AdminCard({
  panorama,
  sortMode,
  onEdit,
  onDelete,
}: {
  panorama: Panorama;
  sortMode: boolean;
  onEdit: (p: Panorama) => void;
  onDelete: (p: Panorama) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: panorama.id,
    disabled: !sortMode,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`admin-card${isDragging ? ' is-dragging' : ''}${sortMode ? ' sort-mode' : ''}`}
    >
      {sortMode && (
        <button
          type="button"
          className="drag-handle"
          {...attributes}
          {...listeners}
          title="拖动排序"
          aria-label="拖动排序"
        >
          ⠿
        </button>
      )}
      <div
        className="admin-card-thumb"
        style={{ backgroundImage: `url(${panorama.thumbnail_url || panorama.image_url})` }}
      />
      {!sortMode && (
        <>
          <div className="admin-card-body">
            <h3>{panorama.title}</h3>
            {panorama.location_name && <div className="card-coord">📍 {panorama.location_name}</div>}
          </div>
          <div className="admin-card-actions">
            <button type="button" className="btn btn-sm" onClick={() => onEdit(panorama)}>
              编辑
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => onDelete(panorama)}>
              删除
            </button>
          </div>
        </>
      )}
    </div>
  );
}
