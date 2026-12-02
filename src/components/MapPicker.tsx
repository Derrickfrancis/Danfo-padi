"use client";

import "leaflet/dist/leaflet.css";
import type { Circle, LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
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
export function MapPicker({
  title,
  stops,
  initial,
  onConfirm,
  onCancel,
}: MapPickerProps) {
  const container = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const youRef = useRef<LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  // Where the map opens. Decided once, when the screen opens.
  const [start] = useState(() => roundPin(initial ?? centerOfStops(stops)));
  const [startZoom] = useState(() => (initial ? 16 : 14));
  const [center, setCenter] = useState<Point>(start);
  const [mapFailed, setMapFailed] = useState(false);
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

  // Draws the map. Leaflet is only fetched now, when the screen opens.
  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;

    let cancelled = false;
    let removeMap: (() => void) | undefined;

    import("leaflet")
      .then((L) => {
        if (cancelled) return;
        const map = L.map(element, { zoomControl: true }).setView(
          [start.lat, start.lng],
          startZoom,
        );

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          // OpenStreetMap requires this credit to be visible on the map.
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);

        // Every stop we know, so the person can see where we cover.
        for (const stop of stops) {
          L.circleMarker([stop.lat, stop.lng], {
            radius: 6,
            color: "#5B2BD6",
            weight: 2,
            fillColor: "#5B2BD6",
            fillOpacity: 0.85,
            interactive: false,
          }).addTo(map);
        }

        map.on("moveend", () => {
          const middle = map.getCenter();
          setCenter(roundPin({ lat: middle.lat, lng: middle.lng }));
        });

        leafletRef.current = L;
        mapRef.current = map;
        youRef.current = L.layerGroup().addTo(map);

        removeMap = () => {
          map.remove();
          mapRef.current = null;
          youRef.current = null;
        };
      })
      .catch(() => {
        if (!cancelled) setMapFailed(true);
      });

    return () => {
      cancelled = true;
      removeMap?.();
    };
  }, [start, startZoom, stops]);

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
        const L = leafletRef.current;
        const map = mapRef.current;
        const layer = youRef.current;
        if (!fix) {
          setFind({ status: "outside", accuracy: null });
          return;
        }
        if (L && map && layer) {
          layer.clearLayers();
          const circle: Circle = L.circle([fix.lat, fix.lng], {
            radius: fix.accuracy,
            color: "#2563EB",
            weight: 1,
            fillOpacity: 0.12,
            interactive: false,
          }).addTo(layer);
          L.circleMarker([fix.lat, fix.lng], {
            radius: 6,
            color: "#FFFFFF",
            weight: 2,
            fillColor: "#2563EB",
            fillOpacity: 1,
            interactive: false,
          }).addTo(layer);
          // Zoom so the whole circle is visible, but never closer than street level.
          map.fitBounds(circle.getBounds(), { maxZoom: 17 });
        }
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
