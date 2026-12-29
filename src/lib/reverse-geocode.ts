import type { Point } from "./geo";
import { distanceMeters } from "./geo";
import type { PickerStop } from "./pin";

const MAX_LABEL_CHARS = 200;

type GeocoderResult = {
  formatted_address?: string;
  types?: string[];
  geometry?: { location_type?: string };
};

// The small part of Google's geocoder that we use, so the tests can use a pretend one.
export type GeocoderApi = {
  geocode(request: {
    location: { lat: number; lng: number };
    language: string;
  }): Promise<{ results: GeocoderResult[] }>;
};

// A plus code, such as "H82W+P92" or "RMVR+X3": a code, not an address a person would recognise.
// Google sometimes puts one inside a business's address, so whole addresses are checked for it.
const PLUS_CODE = /\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b/;

// How complete an address of each kind is, best first. A street address or building has a house
// number; a business may only have a street; a road or an area is vaguer still.
const TYPE_RANK: readonly (readonly string[])[] = [
  ["street_address", "premise", "subpremise"],
  ["establishment", "point_of_interest"],
  ["route", "intersection"],
  ["neighborhood", "sublocality", "sublocality_level_1"],
];

// How exactly Google placed it: on the building itself, estimated along the street, or the middle
// of a road or area.
const LOCATION_RANK = ["ROOFTOP", "RANGE_INTERPOLATED", "GEOMETRIC_CENTER", "APPROXIMATE"];

function typeRank(result: GeocoderResult): number {
  const index = TYPE_RANK.findIndex((group) =>
    group.some((type) => result.types?.includes(type)),
  );
  return index === -1 ? TYPE_RANK.length : index;
}

function locationRank(result: GeocoderResult): number {
  const index = LOCATION_RANK.indexOf(result.geometry?.location_type ?? "");
  return index === -1 ? LOCATION_RANK.length : index;
}

// Picks the most complete address from Google's answers: a street address with a house number,
// placed on the building, if there is one. Plus codes are never chosen. Among equally good
// answers Google's own order wins, as it lists the closest first.
export function bestAddress(results: readonly GeocoderResult[]): string | null {
  const usable = results
    .map((result, order) => ({
      address: result.formatted_address?.replace(/\s+/g, " ").trim() ?? "",
      type: typeRank(result),
      location: locationRank(result),
      order,
      isCode: result.types?.includes("plus_code") ?? false,
    }))
    .filter((r) => r.address !== "" && !r.isCode && !PLUS_CODE.test(r.address))
    .sort((x, y) => x.type - y.type || x.location - y.location || x.order - y.order);
  return usable[0]?.address.slice(0, MAX_LABEL_CHARS) ?? null;
}

// Turns a position into a street address, or nothing if that is not possible. Failures are quiet on
// purpose: the home screen then tries the nearest place's address instead.
export async function addressFor(
  geocoder: GeocoderApi,
  point: Point,
): Promise<string | null> {
  try {
    const { results } = await geocoder.geocode({
      location: { lat: point.lat, lng: point.lng },
      language: "en",
    });
    return bestAddress(results);
  } catch {
    return null;
  }
}

// The small part of Google's Places library used when the address lookup fails: the places
// nearest a position. Places already powers the address search, so it works with the same key.
export type NearbyPlacesApi = {
  Place: {
    searchNearby(request: {
      fields: string[];
      locationRestriction: { center: { lat: number; lng: number }; radius: number };
      rankPreference: string;
      maxResultCount: number;
      language: string;
    }): Promise<{ places: { formattedAddress?: string | null; displayName?: string | null }[] }>;
  };
};

// Only places this close are used, so the address is where the person is standing.
export const NEARBY_RADIUS_METERS = 60;

// The address of the place nearest a position, or nothing. Plus codes are never used.
export async function nearbyAddressFor(
  places: NearbyPlacesApi,
  point: Point,
): Promise<string | null> {
  try {
    const { places: found } = await places.Place.searchNearby({
      fields: ["formattedAddress", "displayName"],
      locationRestriction: {
        center: { lat: point.lat, lng: point.lng },
        radius: NEARBY_RADIUS_METERS,
      },
      rankPreference: "DISTANCE",
      maxResultCount: 5,
      language: "en",
    });
    for (const place of found ?? []) {
      const address = place.formattedAddress?.replace(/\s+/g, " ").trim() ?? "";
      if (address !== "" && !PLUS_CODE.test(address)) return address.slice(0, MAX_LABEL_CHARS);
    }
    return null;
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

// Your exact position as numbers, shown until (or instead of) a street address. Five decimal places
// is about a metre, as exact as a phone's GPS gets.
export function coordinatesLabel(point: Point): string {
  return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
}
