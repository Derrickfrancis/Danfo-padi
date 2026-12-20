import { english, type Translate } from "./messages";
import type { Stop } from "./domain";
import { distanceMeters, type Point } from "./geo";

// How far a person is willing to walk to a stop. It matches the search's own default.
const DEFAULT_WALK_METERS = 600;

export type NearestStop = { stop: Stop; meters: number };

// The stop closest to a place, however far away it is, or nothing if there are no stops at all.
export function nearestStop(
  point: Point,
  stops: readonly Stop[],
): NearestStop | null {
  let best: NearestStop | null = null;
  for (const stop of stops) {
    const meters = distanceMeters(point, stop);
    if (best === null || meters < best.meters) best = { stop, meters };
  }
  return best;
}

// A rough distance in words. GPS and our own data are not exact, so it is rounded.
export function roughDistance(meters: number): string {
  if (meters < 100) return `${Math.max(Math.round(meters / 10) * 10, 10)} m`;
  if (meters < 1000) return `${Math.round(meters / 50) * 50} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

// Explains why a search found nothing: either a place is outside the areas we know, or we know
// both places but no ride connects them yet. Only stop names from our own data are ever shown.
export function describeNoRoutes(
  stops: readonly Stop[],
  origin: Point,
  destination: Point,
  maxWalkMeters: number = DEFAULT_WALK_METERS,
  t: Translate = english,
): string {
  const start = nearestStop(origin, stops);
  const end = nearestStop(destination, stops);
  if (start === null || end === null) return t("coverage.none");

  const startFar = start.meters > maxWalkMeters;
  const endFar = end.meters > maxWalkMeters;
  const detail = (place: string, near: NearestStop) =>
    t("coverage.near", {
      place,
      stop: near.stop.name,
      distance: roughDistance(near.meters),
    });
  const yourStart = t("coverage.yourStart");
  const yourEnd = t("coverage.yourDestination");
  const fewAreas = t("coverage.fewAreas");

  if (startFar && endFar) {
    return `${detail(yourStart, start)} ${detail(yourEnd, end)} ${fewAreas}`;
  }
  if (startFar) return `${detail(yourStart, start)} ${fewAreas}`;
  if (endFar) return `${detail(yourEnd, end)} ${fewAreas}`;

  return t("coverage.noLink");
}
