import type { Point } from "./geo";

// Builds a Google Maps directions link. The user opens it explicitly; no location is
// sent to Google while choosing a route in Danfo Padi.
export function buildGoogleMapsDirectionsUrl(
  origin: Point,
  destination: Point,
): string {
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
