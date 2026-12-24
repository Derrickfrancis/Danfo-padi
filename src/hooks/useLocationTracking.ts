"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createLocationTracker,
  type Fix,
  type TrackerState,
} from "@/lib/location-tracker";

// Lets a screen follow the phone's position, but only when asked. The position stays in memory
// here and is forgotten when following stops. Following also stops by itself when the screen closes.
// `onFix` hears each new position, for trip sharing (src/lib/trip-trace.ts), which keeps only the
// bus stops passed.
export function useLocationTracking(onFix?: (fix: Fix) => void) {
  const onFixRef = useRef(onFix);
  useEffect(() => {
    onFixRef.current = onFix;
  });
  const [state, setState] = useState<TrackerState>({
    status: "off",
    fix: null,
  });
  const tracker = useRef<ReturnType<typeof createLocationTracker> | null>(null);

  useEffect(() => {
    const created = createLocationTracker(
      typeof navigator === "undefined" ? undefined : navigator.geolocation,
      (next) => {
        setState(next);
        if (next.status === "tracking" && next.fix) onFixRef.current?.(next.fix);
      },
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
