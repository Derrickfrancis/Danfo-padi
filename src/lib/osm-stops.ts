import { distanceMeters, type Point } from "./geo";

// Turning OpenStreetMap's answer into a list of stops, and comparing it with ours. The download
// itself is in scripts/osm-stops.ts; this part is separate so it can be tested without a network.

export type OsmStop = {
  osmId: string; // "node/123", so anyone can look it up on openstreetmap.org
  name: string;
  lat: number;
  lng: number;
  kind: "bus_stop" | "station" | "platform";
};

export type OsmComparison = OsmStop & {
  nearest: { id: string; name: string; meters: number } | null;
  isNew: boolean; // no stop of ours within the match distance
};

// The area to download: from Trade Fair and Mile 2 in the south-west to Alausa and Ketu in the
// north-east, which holds every stop the app covers (Isolo, Oshodi, Ikeja, Yaba, Surulere and more).
export const ISOLO_AREA = { south: 6.45, west: 3.23, north: 6.625, east: 3.395 } as const;

// Two stops closer than this are taken to be the same place.
export const SAME_STOP_METERS = 150;

type Box = { south: number; west: number; north: number; east: number };

// The Overpass query for every bus stop, bus station and platform in an area that has a name.
export function overpassQuery(box: Box): string {
  const b = `${box.south},${box.west},${box.north},${box.east}`;
  return `[out:json][timeout:60];
(
  node["highway"="bus_stop"]["name"](${b});
  node["public_transport"~"platform|stop_position|station"]["name"](${b});
  node["amenity"="bus_station"]["name"](${b});
  way["amenity"="bus_station"]["name"](${b});
);
out center tags;`;
}

type OverpassElement = {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

const cleanName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 120);

// Reads Overpass's JSON. Anything without a name or a position is skipped, and stops that are the
// same name within a few metres (a stop mapped on both sides of the road) are kept once.
export function parseOverpass(json: unknown): OsmStop[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const stops: OsmStop[] = [];
  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const name = el.tags?.name ? cleanName(el.tags.name) : "";
    if (!name || typeof lat !== "number" || typeof lng !== "number") continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const tags = el.tags ?? {};
    const kind: OsmStop["kind"] =
      tags.amenity === "bus_station" || tags.public_transport === "station"
        ? "station"
        : tags.highway === "bus_stop"
          ? "bus_stop"
          : "platform";
    const duplicate = stops.some(
      (s) =>
        s.name.toLowerCase() === name.toLowerCase() &&
        distanceMeters(s, { lat, lng }) < SAME_STOP_METERS,
    );
    if (!duplicate)
      stops.push({ osmId: `${el.type ?? "node"}/${el.id ?? 0}`, name, lat, lng, kind });
  }
  return stops.sort((a, b) => a.name.localeCompare(b.name));
}

// Pairs each OpenStreetMap stop with our nearest stop, and marks the ones we do not have yet.
export function compareWithOurs(
  osm: readonly OsmStop[],
  ours: readonly (Point & { id: string; name: string })[],
): OsmComparison[] {
  return osm.map((stop) => {
    let nearest: OsmComparison["nearest"] = null;
    for (const s of ours) {
      const meters = distanceMeters(stop, s);
      if (nearest === null || meters < nearest.meters)
        nearest = { id: s.id, name: s.name, meters: Math.round(meters) };
    }
    return {
      ...stop,
      nearest,
      isNew: nearest === null || nearest.meters > SAME_STOP_METERS,
    };
  });
}
