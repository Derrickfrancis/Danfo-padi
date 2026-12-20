import "server-only";

import type { Network, Route, RouteStop, Segment, Stop } from "./domain";
import { checkNetwork } from "./network-checks";
import routesJson from "@/data/routes.json";
import routeStopsJson from "@/data/route-stops.json";
import segmentsJson from "@/data/segments.json";
import stopsJson from "@/data/stops.json";
import segmentShapesJson from "@/data/segment-shapes.json";
import { decodePolyline, type LatLng } from "./polyline";

/* ---------- Loading the data ---------- */

let cached: Network | null = null;

// Reads the four files, checks them, and keeps the result in memory.
// If anything is wrong we stop with a clear message instead of using bad data.
function load(): Network {
  if (cached) return cached;

  const { network, problems } = checkNetwork({
    stops: stopsJson,
    routes: routesJson,
    route_stops: routeStopsJson,
    segments: segmentsJson,
  });

  if (!network || problems.length > 0) {
    throw new Error(
      `Route data has problems:\n${problems.slice(0, 5).join("\n")}`,
    );
  }

  cached = network;
  return cached;
}

/* ---------- What the rest of the app uses ---------- */

// These are async on purpose. Reading from Supabase will be async, so the
// code that calls these will not need to change when we switch.

export async function getNetwork(): Promise<Network> {
  return load();
}

export async function getStops(): Promise<Stop[]> {
  return load().stops;
}

export async function getStop(id: string): Promise<Stop | undefined> {
  return load().stops.find((stop) => stop.id === id);
}

export async function getRoutes(): Promise<Route[]> {
  return load().routes;
}

export async function getRouteStops(): Promise<RouteStop[]> {
  return load().route_stops;
}

export async function getSegments(): Promise<Segment[]> {
  return load().segments;
}

/* ---------- Road shapes ---------- */

let cachedShapes: Map<string, LatLng[]> | null = null;

// A shape must stay in and around Lagos. Anything else is a broken file and is not drawn.
const inLagos = (point: LatLng) =>
  point.lat >= 6.2 && point.lat <= 6.9 && point.lng >= 2.6 && point.lng <= 4.5;

// The road each ride follows, from src/data/segment-shapes.json, made by "npm run road-shapes".
// A ride with no shape, or a shape that does not read correctly, is simply drawn as a straight line.
function loadShapes(): Map<string, LatLng[]> {
  if (cachedShapes) return cachedShapes;
  const rideIds = new Set(load().segments.map((segment) => segment.id));
  const shapes = new Map<string, LatLng[]>();
  for (const [id, text] of Object.entries(
    segmentShapesJson as Record<string, unknown>,
  )) {
    if (!rideIds.has(id) || typeof text !== "string" || text.length > 20_000)
      continue;
    const points = decodePolyline(text);
    if (points && points.length >= 2 && points.every(inLagos))
      shapes.set(id, points);
  }
  cachedShapes = shapes;
  return shapes;
}

export async function getSegmentShapes(): Promise<Map<string, LatLng[]>> {
  return loadShapes();
}
