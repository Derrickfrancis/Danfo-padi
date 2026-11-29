"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createLocationTracker,
  type TrackerState,
} from "@/lib/location-tracker";

// Lets a screen follow the phone's position, but only when asked. The position stays in memory
// here and is forgotten when following stops. Following also stops by itself when the screen closes.
export function useLocationTracking() {
  const [state, setState] = useState<TrackerState>({
    status: "off",
    fix: null,
  });
  const tracker = useRef<ReturnType<typeof createLocationTracker> | null>(null);

  useEffect(() => {
    const created = createLocationTracker(
      typeof navigator === "undefined" ? undefined : navigator.geolocation,
      setState,
    );
    tracker.current = created;
    return () => {
      created.dispose();
      tracker.current = null;
    };
  }, []);

  const start = useCallback(() => tracker.current?.start(), []);
  const stop = useCallback(() => tracker.current?.stop(), []);

  return { status: state.status, fix: state.fix, start, stop };
}
