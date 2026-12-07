import type { Stop } from "./domain";
import { distanceMeters, type Point } from "./geo";
import type { TripOption } from "./search";

export type MapPoint = { lat: number; lng: number };
export type MapStop = MapPoint & { label: string };

// Everything the map needs, as plain numbers and words, so it can be sent to the phone.
export type TripMapData = {
  path: MapPoint[]; // the line to draw, in order
  stops: MapStop[]; // the dots, in order, with a name for each
};

// Stops within eight metres are the same map point, even when their coordinates differ slightly.
const SAME_SPOT_METERS = 8;

function sameSpot(a: MapPoint, b: MapPoint): boolean {
  return distanceMeters(a, b) <= SAME_SPOT_METERS;
}

// Works out what to draw for one trip: from where the person starts, through each stop
// on the way, to where they are going. The line is straight between stops, not the road.
export function buildTripMap(
  trip: Pick<TripOption, "journey" | "access">,
  stopById: (id: string) => Stop | undefined,
  origin: Point,
  destination: Point,
): TripMapData {
  const stops: MapStop[] = [
    { lat: origin.lat, lng: origin.lng, label: "Your start" },
  ];

  // Keep the route ordered, but only include one marker for each physical stop.
  function add(point: MapPoint, label: string): void {
    const existing = stops.find((stop) => sameSpot(stop, point));
    if (existing) {
      if (existing === stops[stops.length - 1]) {
        existing.label = label;
      }
      return;
    }
    stops.push({ lat: point.lat, lng: point.lng, label });
  }

  const stopIds = [
    trip.access.stop.id,
    ...trip.journey.legs.map((leg) => leg.to_stop_id),
  ];
  for (const id of stopIds) {
    const stop = stopById(id);
    if (stop) add(stop, stop.name);
  }

  // The destination only gets its own dot if it is not already represented by a stop.
  if (!stops.some((stop) => sameSpot(stop, destination))) {
    stops.push({
      lat: destination.lat,
      lng: destination.lng,
      label: "Your destination",
    });
  }

  return { path: stops.map(({ lat, lng }) => ({ lat, lng })), stops };
}
