import type { Stop } from "./domain";
import { distanceMeters, type Point } from "./geo";
import { english, type Translate } from "./messages";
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

type TripMapOptions = {
  // The road a ride follows, if we have it. A ride without one is drawn as a straight line.
  shapeOf?: (segmentId: string) => readonly MapPoint[] | undefined;
  t?: Translate; // for the names of the start and the destination
};

// Works out what to draw for one trip: from where the person starts, through each stop
// on the way, to where they are going. Each ride follows its road when we have the shape; the
// walks at the two ends are short and drawn straight.
export function buildTripMap(
  trip: Pick<TripOption, "journey" | "access">,
  stopById: (id: string) => Stop | undefined,
  origin: Point,
  destination: Point,
  { shapeOf, t = english }: TripMapOptions = {},
): TripMapData {
  const stops: MapStop[] = [
    { lat: origin.lat, lng: origin.lng, label: t("map.yourStart") },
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
      label: t("map.yourDestination"),
    });
  }

  const straight = stops.map(({ lat, lng }) => ({ lat, lng }));
  const legs = trip.journey.legs;
  if (!shapeOf || !legs.some((leg) => shapeOf(leg.id))) {
    return { path: straight, stops };
  }

  // Along the roads: walk to the first stop, each ride's road (ending exactly at its stop, so the
  // line meets the dot), then the walk to the destination.
  const path: MapPoint[] = [];
  const push = (point: MapPoint) => {
    const last = path[path.length - 1];
    if (!last || !sameSpot(last, point))
      path.push({ lat: point.lat, lng: point.lng });
  };
  push(origin);
  const first = stopById(trip.access.stop.id);
  if (first) push(first);
  for (const leg of legs) {
    for (const point of shapeOf(leg.id) ?? []) push(point);
    const end = stopById(leg.to_stop_id);
    if (end) push(end);
  }
  push(destination);

  return { path, stops };
}
