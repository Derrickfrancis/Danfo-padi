// Road shapes are stored in Google's "encoded polyline" format: a short line of text that packs a
// list of points to five decimal places, about one metre. These turn that text into points and back.
// The format: https://developers.google.com/maps/documentation/utilities/polylinealgorithm

export type LatLng = { lat: number; lng: number };

// Reads one encoded line. Returns null if the text is not a valid encoded line, so bad data is never drawn.
export function decodePolyline(text: string): LatLng[] | null {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  function next(): number | null {
    let result = 0;
    let shift = 0;
    for (;;) {
      if (index >= text.length) return null;
      const byte = text.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) return null;
      result |= (byte & 0x1f) << shift;
      shift += 5;
      if (byte < 0x20) break;
      if (shift > 30) return null;
    }
    return result & 1 ? ~(result >> 1) : result >> 1;
  }

  while (index < text.length) {
    const dLat = next();
    const dLng = next();
    if (dLat === null || dLng === null) return null;
    lat += dLat;
    lng += dLng;
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

function encodeNumber(value: number): string {
  let rest = value < 0 ? ~(value << 1) : value << 1;
  let out = "";
  while (rest >= 0x20) {
    out += String.fromCharCode((0x20 | (rest & 0x1f)) + 63);
    rest >>= 5;
  }
  return out + String.fromCharCode(rest + 63);
}

// Packs points into one encoded line.
export function encodePolyline(points: readonly LatLng[]): string {
  let lastLat = 0;
  let lastLng = 0;
  let out = "";
  for (const point of points) {
    const lat = Math.round(point.lat * 1e5);
    const lng = Math.round(point.lng * 1e5);
    out += encodeNumber(lat - lastLat) + encodeNumber(lng - lastLng);
    lastLat = lat;
    lastLng = lng;
  }
  return out;
}
