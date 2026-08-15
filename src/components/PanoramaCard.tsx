'use client';

import type { Panorama } from '@/lib/supabase';
import { formatCoord } from '@/lib/geo';

export default function PanoramaCard({
  panorama,
  onClick,
}: {
  panorama: Panorama;
  onClick: () => void;
}) {
  const location =
    panorama.location_name ??
    (panorama.latitude != null && panorama.longitude != null
      ? formatCoord(panorama.latitude, panorama.longitude)
      : null);

  return (
    <button type="button" className="card" onClick={onClick}>
      <div
        className="card-thumb"
        style={{ backgroundImage: `url(${panorama.thumbnail_url || panorama.image_url})` }}
      />
      <div className="card-body">
        <h2>{panorama.title}</h2>
        {panorama.description && <p>{panorama.description}</p>}
        {location && <div className="card-coord">📍 {location}</div>}
      </div>
    </button>
  );
}
