import { LAGOS_BOUNDS } from "./api";
import { roughDistance } from "./coverage";
import { distanceMeters, type Point } from "./geo";

// The little the map needs to know about each stop.
export type PickerStop = { id: string; name: string; lat: number; lng: number };

// Where the map starts when we know nothing else: the middle of Lagos.
const LAGOS_CENTRE: Point = { lat: 6.5244, lng: 3.3792 };

// The same walking limit the search uses.
const WALKABLE_METERS = 600;

// A spot chosen by hand is kept to 4 decimal places, about 11 metres. The person chose it on purpose.
export function roundPin(point: Point): Point {
  return {
    lat: Math.round(point.lat * 10_000) / 10_000,
    lng: Math.round(point.lng * 10_000) / 10_000,
  };
}

export function isInsideLagos(point: Point): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= LAGOS_BOUNDS.minLat &&
    point.lat <= LAGOS_BOUNDS.maxLat &&
    point.lng >= LAGOS_BOUNDS.minLng &&
    point.lng <= LAGOS_BOUNDS.maxLng
  );
}

// Where the map should open when the person has not chosen anything yet: the middle of our stops,
// so they see what we cover. With no stops, the middle of Lagos.
export function centerOfStops(stops: readonly PickerStop[]): Point {
  if (stops.length === 0) return LAGOS_CENTRE;
  const lat = stops.reduce((sum, stop) => sum + stop.lat, 0) / stops.length;
  const lng = stops.reduce((sum, stop) => sum + stop.lng, 0) / stops.length;
  return { lat, lng };
}

export type PinDescription = {
  text: string; // one or two plain sentences about the spot under the pin
  usable: boolean; // false when the spot cannot be chosen at all, for example outside Lagos
};

// Says what is near the spot under the pin, in words. Only stop names from our own data are shown.
export function describePin(
  point: Point,
  stops: readonly PickerStop[],
): PinDescription {
  if (!isInsideLagos(point)) {
    return {
      text: "That spot is outside Lagos. Move the map back.",
      usable: false,
    };
  }

  let nearest: { stop: PickerStop; meters: number } | null = null;
  for (const stop of stops) {
    const meters = distanceMeters(point, stop);
    if (nearest === null || meters < nearest.meters) nearest = { stop, meters };
  }
  if (nearest === null)
    return { text: "We do not have any stops yet.", usable: true };

  const base = `Nearest stop: ${nearest.stop.name}, about ${roughDistance(nearest.meters)} away.`;
  if (nearest.meters <= WALKABLE_METERS) return { text: base, usable: true };
  return {
    text: `${base} That is too far to walk, so no routes start here yet. The purple dots are the stops we know.`,
    usable: true,
  };
}
