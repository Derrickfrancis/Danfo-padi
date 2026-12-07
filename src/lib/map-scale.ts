// How many metres one screen pixel covers on a web map, at a given zoom and latitude.
// Dots on a map should stay the same size on the screen however far you zoom, so their size in
// metres has to change with the zoom.
export function metersPerPixel(zoom: number, lat: number): number {
  const safeZoom = Number.isFinite(zoom) ? Math.min(Math.max(zoom, 0), 24) : 14;
  const safeLat = Number.isFinite(lat) ? Math.min(Math.max(lat, -85), 85) : 0;
  return (156_543.03392 * Math.cos((safeLat * Math.PI) / 180)) / 2 ** safeZoom;
}

export function pixelsToMeters(
  pixels: number,
  zoom: number,
  lat: number,
): number {
  return pixels * metersPerPixel(zoom, lat);
}
