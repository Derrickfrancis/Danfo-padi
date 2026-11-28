import { z } from "zod";

// A Google key is a run of letters, digits, dashes and underscores. We do not check the
// exact format Google uses today, only that nothing odd was pasted in: spaces, quotes,
// a line break, or a whole sentence.
const GoogleMapsKey = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/);

// Which service draws the map. OpenStreetMap needs no account or key. Google needs both.
export type MapProvider = "osm" | "google";

export type PublicEnv = {
  mapProvider: MapProvider;
  googleMapsApiKey: string | null; // null means there is no usable Google key
  problems: string[]; // plain sentences for us. They never contain the value itself.
};

type RawPublicEnv = {
  NEXT_PUBLIC_MAP_PROVIDER?: string | undefined;
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?: string | undefined;
};

// Reads the settings that are safe to show in the browser. Nothing here is required:
// with no settings at all, the app uses the OpenStreetMap map. Anything that looks wrong
// is reported and not used.
export function readPublicEnv(raw: RawPublicEnv): PublicEnv {
  const problems: string[] = [];

  // Only the exact word "google" switches to Google. Keep this rule the same as the one in
  // next.config.ts, which decides which map hosts the security policy allows.
  const requested = raw.NEXT_PUBLIC_MAP_PROVIDER;
  const mapProvider: MapProvider = requested === "google" ? "google" : "osm";
  if (
    requested !== undefined &&
    requested !== "" &&
    requested !== "osm" &&
    requested !== "google"
  ) {
    problems.push(
      "NEXT_PUBLIC_MAP_PROVIDER must be osm or google. The OpenStreetMap map is used.",
    );
  }

  let googleMapsApiKey: string | null = null;
  const keyValue = raw.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (keyValue !== undefined && keyValue !== "") {
    const parsed = GoogleMapsKey.safeParse(keyValue);
    if (parsed.success) {
      googleMapsApiKey = parsed.data;
    } else {
      problems.push(
        "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY does not look like a Google key. Check for spaces, quotes, or a missing part.",
      );
    }
  }

  if (mapProvider === "google" && googleMapsApiKey === null) {
    problems.push(
      "The map provider is google but there is no usable Google key, so the map is switched off.",
    );
  }

  return { mapProvider, googleMapsApiKey, problems };
}

// Next.js only fills in NEXT_PUBLIC_ settings when each one is written out by name like
// this, so we list them one by one instead of passing the whole of process.env along.
export const publicEnv: PublicEnv = readPublicEnv({
  NEXT_PUBLIC_MAP_PROVIDER: process.env.NEXT_PUBLIC_MAP_PROVIDER,
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
});
