"use client";

import { useSyncExternalStore } from "react";
import {
  readTripSharing,
  subscribeToTripSharing,
  type TripSharing,
} from "@/lib/trip-sharing-store";

// The rider's answer to "Share your trips?". On the server and for the first draw it is "no", so
// nothing is asked or recorded until the real answer is read.
export function useTripSharing(): TripSharing {
  return useSyncExternalStore(
    subscribeToTripSharing,
    () => readTripSharing(),
    () => "no",
  );
}
