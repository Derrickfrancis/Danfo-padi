import { english, type Translate } from "./messages";
import { LAGOS_BOUNDS } from "./api";
import { distanceMeters } from "./geo";

// The phone's position. It is kept in memory only, never stored, never sent anywhere.
export type Fix = { lat: number; lng: number; accuracy: number };

export type TrackingStatus =
  | "off" // not following
  | "searching" // asked, no position yet
  | "tracking" // following
  | "denied" // the person (or the browser) said no
  | "unavailable"; // this phone cannot tell us where it is

export type TrackerState = { status: TrackingStatus; fix: Fix | null };

// How close counts as "you have got there", and how poor a fix may be before we do not trust it.
export const REACHED_METERS = 80;
export const MAX_USABLE_ACCURACY_METERS = 100;

// Turns what the browser gives us into a position we are willing to use, or nothing.
// Anything that is not a real number, or is outside Lagos, is thrown away.
export function readFix(position: {
  coords: { latitude: number; longitude: number; accuracy: number };
}): Fix | null {
  const { latitude, longitude, accuracy } = position.coords;
  if (![latitude, longitude, accuracy].every((value) => Number.isFinite(value)))
    return null;
  if (accuracy < 0) return null;
  const inLagos =
    latitude >= LAGOS_BOUNDS.minLat &&
    latitude <= LAGOS_BOUNDS.maxLat &&
    longitude >= LAGOS_BOUNDS.minLng &&
    longitude <= LAGOS_BOUNDS.maxLng;
  return inLagos ? { lat: latitude, lng: longitude, accuracy } : null;
}

type Target = { lat: number; lng: number };

export function metersTo(fix: Fix, target: Target): number {
  return distanceMeters(fix, target);
}

// True when the position is close to the target AND good enough to be believed.
export function hasReached(fix: Fix, target: Target): boolean {
  return (
    fix.accuracy <= MAX_USABLE_ACCURACY_METERS &&
    metersTo(fix, target) <= REACHED_METERS
  );
}

// A short sentence about how far away something is. Rounded, because GPS is not that exact.
export function describeDistance(
  meters: number,
  name: string,
  reached: boolean,
  t: Translate = english,
): string {
  if (reached) return t("distance.at", { stop: name });
  const distance =
    meters < 100
      ? `${Math.max(Math.round(meters / 10) * 10, 10)} m`
      : meters < 1000
        ? `${Math.round(meters / 50) * 50} m`
        : `${(meters / 1000).toFixed(1)} km`;
  return t("distance.to", { distance, stop: name });
}

// The part of the browser's location tool that we use. Passing it in lets the tests use a pretend one.
type GeolocationLike = Pick<Geolocation, "watchPosition" | "clearWatch">;

// Follows the phone's position when asked, and tells `onChange` about every change.
// It can be stopped at any time, and it never keeps a history.
export function createLocationTracker(
  geolocation: GeolocationLike | undefined,
  onChange: (state: TrackerState) => void,
) {
  let watchId: number | null = null;
  let state: TrackerState = { status: "off", fix: null };

  function publish(next: TrackerState): void {
    state = next;
    onChange(state);
  }

  function stopWatching(): void {
    if (watchId !== null && geolocation) geolocation.clearWatch(watchId);
    watchId = null;
  }

  return {
    start(): void {
      if (watchId !== null) return; // already following
      if (!geolocation) {
        publish({ status: "unavailable", fix: null });
        return;
      }
      publish({ status: "searching", fix: null });
      watchId = geolocation.watchPosition(
        (position) => {
          const fix = readFix(position);
          if (fix) publish({ status: "tracking", fix });
        },
        (error) => {
          if (error.code === 3) return; // a timeout is normal indoors. Keep waiting.
          stopWatching();
          publish({
            status: error.code === 1 ? "denied" : "unavailable",
            fix: null,
          });
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
      );
    },

    // Stop following, forget the position, and say so.
    stop(): void {
      stopWatching();
      publish({ status: "off", fix: null });
    },

    // Stop following quietly, for when the screen is being closed.
    dispose(): void {
      stopWatching();
    },

    getState(): TrackerState {
      return state;
    },
  };
}
