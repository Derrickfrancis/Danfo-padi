"use client";

import { useEffect, useRef, useState } from "react";
import { publicEnv } from "@/lib/env";
import type { Point } from "@/lib/geo";
import { readFix } from "@/lib/location-tracker";
import {
  centerOfStops,
  describePin,
  roundPin,
  type PickerStop,
} from "@/lib/pin";
import { primaryButton } from "@/lib/ui";
import { PinIcon } from "./Icons";
import { createPickerEngine, type PickerEngine } from "./pickerEngines";

type FindStatus =
  | "idle"
  | "finding"
  | "found"
  | "denied"
  | "unavailable"
  | "outside";

type MapPickerProps = {
  title: string; // for example "Where are you starting from?"
  stops: PickerStop[]; // every stop we know, shown as purple dots
  initial: Point | null; // where to open the map, or null to show our stops
  onConfirm: (point: Point) => void;
  onCancel: () => void;
};

const secondaryButton =
  "flex min-h-[52px] flex-1 items-center justify-center rounded-field border border-line-mid bg-white text-base font-bold text-primary disabled:cursor-not-allowed disabled:opacity-50";

// A full-screen map for choosing a spot. A pin stays in the middle of the screen and the person
// moves the map underneath it. Nothing is sent to the map service until the screen is opened.
// The same screen works with whichever map service the app is set to use.
export function MapPicker({
  title,
  stops,
  initial,
  onConfirm,
  onCancel,
}: MapPickerProps) {
  const { mapProvider: provider, googleMapsApiKey: apiKey } = publicEnv;
  const container = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const engine = useRef<PickerEngine | null>(null);

  // Where the map opens. Decided once, when the screen opens.
  const [start] = useState(() => roundPin(initial ?? centerOfStops(stops)));
  const [startZoom] = useState(() => (initial ? 16 : 14));
  const [center, setCenter] = useState<Point>(start);
  const [mapFailed, setMapFailed] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const [find, setFind] = useState<{
    status: FindStatus;
    accuracy: number | null;
  }>({ status: "idle", accuracy: null });

  // Escape closes the screen, and the heading gets the focus so a screen reader starts there.
  useEffect(() => {
    heading.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // Draws the map. The map service's code is only fetched now, when the screen opens.
  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;

    const controller = new AbortController();
    let cancelled = false;
    let made: PickerEngine | undefined;

    createPickerEngine(provider, apiKey, {
      element,
      start,
      zoom: startZoom,
      stops,
      onMove: setCenter,
    }, controller.signal)
      .then((created) => {
        if (cancelled) {
          created?.dispose();
          return;
        }
        if (!created) {
          setMapFailed(true);
          return;
        }
        made = created;
        engine.current = created;
        setUsingFallback(created.provider !== provider);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error(
          "The map picker could not load.",
          error instanceof Error
            ? `${error.name}: ${error.message}`
            : "unknown error",
        );
        setMapFailed(true);
      });

    return () => {
      cancelled = true;
      controller.abort();
      made?.dispose();
      engine.current = null;
    };
  }, [provider, apiKey, start, startZoom, stops]);

  // Shows where the phone thinks it is, with a circle for how unsure that is. The person then moves
  // the map until the pin is on their real spot. This only runs when the button is tapped.
  function findMe() {
    if (!("geolocation" in navigator)) {
      setFind({ status: "unavailable", accuracy: null });
      return;
    }
    setFind({ status: "finding", accuracy: null });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const fix = readFix(position);
        if (!fix) {
          setFind({ status: "outside", accuracy: null });
          return;
        }
        engine.current?.showDevice(fix);
        setFind({ status: "found", accuracy: fix.accuracy });
      },
      (error) =>
        setFind({
          status: error.code === 1 ? "denied" : "unavailable",
          accuracy: null,
        }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }

  const description = describePin(center, stops);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-title"
      className="fixed top-0 left-1/2 z-50 flex h-dvh w-full max-w-[430px] -translate-x-1/2 flex-col bg-white"
    >
      <header className="flex items-center justify-between gap-3 px-6 pt-safe pb-3">
        <h2
          id="picker-title"
          ref={heading}
          tabIndex={-1}
          className="text-lg font-extrabold outline-none"
        >
          {title}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 px-2 text-sm font-bold text-primary"
        >
          Cancel
        </button>
      </header>

      <div className="relative isolate min-h-0 flex-1">
        <div ref={container} className="absolute inset-0 bg-primary-light" />
        {!mapFailed && (
          <div className="pointer-events-none absolute top-1/2 left-1/2 z-[1000] -translate-x-1/2 -translate-y-full text-primary">
            <PinIcon size={40} />
          </div>
        )}
        {mapFailed && (
          <p
            role="alert"
            className="absolute inset-x-6 top-6 z-[1000] rounded-chip bg-white p-3 text-sm text-muted shadow"
          >
            The map could not load. Go back and type the place instead.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 px-6 pt-4 pb-safe">
        {usingFallback && (
          <p
            role="status"
            className="rounded-chip bg-primary-light px-3.5 py-2.5 text-[13px] font-semibold text-primary-deep"
          >
            Google Maps could not load, so this picker is using OpenStreetMap.
          </p>
        )}
        <p role="status" className="text-sm leading-normal font-semibold">
          {description.text}
        </p>

        {find.status === "finding" && (
          <p className="text-[13px] text-muted">
            Finding where your device thinks you are...
          </p>
        )}
        {find.status === "found" && find.accuracy !== null && (
          <p className="text-[13px] leading-normal text-muted">
            {`Your device says you are inside the blue circle (about ${Math.round(find.accuracy)} m wide). Move the map so the pin is on your exact spot.`}
          </p>
        )}
        {find.status === "denied" && (
          <p role="alert" className="text-[13px] leading-normal text-muted">
            Location is blocked for this site. Allow it in your browser
            settings, or just move the map to your spot.
          </p>
        )}
        {find.status === "unavailable" && (
          <p role="alert" className="text-[13px] leading-normal text-muted">
            We could not get your location. Move the map to your spot instead.
          </p>
        )}
        {find.status === "outside" && (
          <p role="alert" className="text-[13px] leading-normal text-muted">
            Your device reports a position outside Lagos, so we ignored it. Move
            the map to your real spot.
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={findMe}
            disabled={mapFailed}
            className={secondaryButton}
          >
            My location
          </button>
          <button
            type="button"
            onClick={() => onConfirm(center)}
            disabled={!description.usable || mapFailed}
            className={`${primaryButton} flex-1`}
          >
            Use this spot
          </button>
        </div>
      </div>
    </div>
  );
}
