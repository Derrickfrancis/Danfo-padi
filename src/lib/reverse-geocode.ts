import type { Point } from "./geo";
import { distanceMeters } from "./geo";
import type { PickerStop } from "./pin";

const MAX_LABEL_CHARS = 200;

type GeocoderResult = { formatted_address?: string; types?: string[] };

// The small part of Google's geocoder that we use, so the tests can use a pretend one.
export type GeocoderApi = {
  geocode(request: {
    location: { lat: number; lng: number };
    language: string;
  }): Promise<{ results: GeocoderResult[] }>;
};

// Turns a position into a street address, or nothing if that is not possible. Failures are quiet on
// purpose: the screen then keeps saying "My current location".
export async function addressFor(
  geocoder: GeocoderApi,
  point: Point,
): Promise<string | null> {
  try {
    const { results } = await geocoder.geocode({
      location: { lat: point.lat, lng: point.lng },
      language: "en",
    });
    // A "plus code" such as "RMVR+X3 Lagos" is a code, not an address a person would recognise.
    const best = results.find(
      (result) =>
        result.formatted_address && !result.types?.includes("plus_code"),
    );
    const address = best?.formatted_address?.replace(/\s+/g, " ").trim();
    return address ? address.slice(0, MAX_LABEL_CHARS) : null;
  } catch {
    return null;
  }
}

// The stop closest to a position, however far away, or nothing if there are no stops. It only
// ever uses stop names from our own data.
export function closestStop(
  point: Point,
  stops: readonly PickerStop[],
): { name: string; meters: number } | null {
  let nearest: { name: string; meters: number } | null = null;
  for (const stop of stops) {
    const meters = distanceMeters(point, stop);
    if (nearest === null || meters < nearest.meters)
      nearest = { name: stop.name, meters };
  }
  return nearest;
}
