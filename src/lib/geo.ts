export function formatCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}°${ns} ${Math.abs(lon).toFixed(5)}°${ew}`;
}

export function mapUrl(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
}

// 反查具体地址（免费、无需 key；失败返回 null，展示时回退到坐标）
export async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`,
    );
    if (!res.ok) return null;
    const j = await res.json();
    const parts: string[] = [];
    if (j.principalSubdivision) parts.push(j.principalSubdivision);
    if (j.city) parts.push(j.city);
    if (j.locality) parts.push(j.locality);
    return parts.length ? parts.join(' · ') : null;
  } catch {
    return null;
  }
}
