// Small helpers for the data scripts that ask Google. They read the Maps key from your own
// .env.local, which never leaves this computer except in the request to Google itself.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnvText } from "../src/lib/env-file";

export function googleKey(): string {
  let text: string;
  try {
    text = readFileSync(join(process.cwd(), ".env.local"), "utf8");
  } catch {
    throw new Error("Could not find .env.local. Run this from the project folder.");
  }
  const key = parseEnvText(text).NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(key))
    throw new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is missing from .env.local.");
  return key;
}

const headers = (key: string, fields: string) => ({
  "Content-Type": "application/json",
  "X-Goog-Api-Key": key,
  "X-Goog-FieldMask": fields,
  // The key is limited to our own pages, so the scripts say they come from the local app.
  Referer: "http://localhost:3000/",
});

export type PlaceCandidate = {
  id: string; // Google's own id for the place, the same whatever words found it
  name: string;
  address: string;
  lat: number;
  lng: number;
};

// Looks a place up by name, preferring places near Isolo (the middle of the area the app covers),
// and returns Google's best few matches.
export async function findPlace(
  key: string,
  query: string,
): Promise<PlaceCandidate[]> {
  const response = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: headers(
        key,
        "places.id,places.displayName,places.formattedAddress,places.location",
      ),
      body: JSON.stringify({
        textQuery: query,
        regionCode: "NG",
        pageSize: 3,
        locationBias: {
          circle: {
            center: { latitude: 6.535, longitude: 3.33 },
            radius: 8000,
          },
        },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) throw new Error(`Google Places answered ${response.status}`);
  const json = (await response.json()) as {
    places?: {
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
    }[];
  };
  return (json.places ?? []).flatMap((place) =>
    place.location
      ? [
          {
            id: place.id ?? "",
            name: place.displayName?.text ?? "",
            address: place.formattedAddress ?? "",
            lat: Number(place.location.latitude.toFixed(6)),
            lng: Number(place.location.longitude.toFixed(6)),
          },
        ]
      : [],
  );
}

type Point = { lat: number; lng: number };

// How long Google says the drive takes on an empty road, in seconds, and how far it is.
export async function driveTime(
  key: string,
  from: Point,
  to: Point,
): Promise<{ seconds: number; meters: number }> {
  const point = (p: Point) => ({
    location: { latLng: { latitude: p.lat, longitude: p.lng } },
  });
  const response = await fetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      headers: headers(key, "routes.staticDuration,routes.distanceMeters"),
      body: JSON.stringify({
        origin: point(from),
        destination: point(to),
        travelMode: "DRIVE",
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) throw new Error(`Google Routes answered ${response.status}`);
  const json = (await response.json()) as {
    routes?: { staticDuration?: string; distanceMeters?: number }[];
  };
  const route = json.routes?.[0];
  const seconds = Number.parseInt(route?.staticDuration ?? "", 10);
  if (!route || !Number.isFinite(seconds))
    throw new Error("Google found no drive between those points.");
  return { seconds, meters: route.distanceMeters ?? 0 };
}

// The road Google would drive between two points, as an encoded line, with its length.
export async function driveShape(
  key: string,
  from: Point,
  to: Point,
): Promise<{ polyline: string; meters: number }> {
  const point = (p: Point) => ({
    location: { latLng: { latitude: p.lat, longitude: p.lng } },
  });
  const response = await fetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      headers: headers(key, "routes.polyline.encodedPolyline,routes.distanceMeters"),
      body: JSON.stringify({
        origin: point(from),
        destination: point(to),
        travelMode: "DRIVE",
        polylineQuality: "OVERVIEW",
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) throw new Error(`Google Routes answered ${response.status}`);
  const json = (await response.json()) as {
    routes?: { polyline?: { encodedPolyline?: string }; distanceMeters?: number }[];
  };
  const route = json.routes?.[0];
  const polyline = route?.polyline?.encodedPolyline;
  if (!route || !polyline) throw new Error("Google found no road between those points.");
  return { polyline, meters: route.distanceMeters ?? 0 };
}
