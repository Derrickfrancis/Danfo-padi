"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { publicEnv, type MapProvider } from "@/lib/env";
import { loadGoogleMaps, onMapsAuthFailure } from "@/lib/google-maps-loader";
import type { TripMapData } from "@/lib/trip-map";

type Status = "idle" | "loading" | "ready" | "failed";

const PROVIDER_NAMES: Record<MapProvider, string> = {
  osm: "OpenStreetMap",
  google: "Google",
};

// Draws the trip on a Google map: a purple line, and a dot at every stop.
async function drawGoogleRoute(
  element: HTMLElement,
  data: TripMapData,
): Promise<void> {
  const {
    Map: GoogleMap,
    Polyline,
    Circle,
  } = await google.maps.importLibrary("maps");
  const { LatLngBounds } = await google.maps.importLibrary("core");

  const map = new GoogleMap(element, {
    center: data.path[0],
    zoom: 14,
    disableDefaultUI: true, // switch off every button, then bring back only the zoom control
    zoomControl: true,
    gestureHandling: "cooperative", // one finger scrolls the page, two fingers move the map
    clickableIcons: false, // no pop-ups for shops and landmarks
  });

  new Polyline({
    map,
    path: data.path,
    strokeColor: "#5B2BD6",
    strokeOpacity: 0.9,
    strokeWeight: 5,
  });

  const bounds = new LatLngBounds();
  for (const stop of data.stops) {
    new Circle({
      map,
      center: stop,
      radius: 35,
      strokeColor: "#5B2BD6",
      strokeWeight: 3,
      fillColor: "#FFFFFF",
      fillOpacity: 1,
    });
    bounds.extend(stop);
  }
  map.fitBounds(bounds, 40);
}

// Draws the same picture on an OpenStreetMap map, using the Leaflet library. Leaflet is only
// fetched when the map is asked for. Returns a function that removes the map again.
async function drawOpenStreetMapRoute(
  element: HTMLElement,
  data: TripMapData,
): Promise<() => void> {
  const L = await import("leaflet");

  const map = L.map(element, {
    zoomControl: true,
    scrollWheelZoom: false, // the mouse wheel keeps scrolling the page
    dragging: !L.Browser.mobile, // on a phone, one finger scrolls the page and two fingers move the map
  });

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    // OpenStreetMap requires this credit to be visible on the map.
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  }).addTo(map);

  const points = data.path.map((point) => L.latLng(point.lat, point.lng));
  L.polyline(points, { color: "#5B2BD6", weight: 5, opacity: 0.9 }).addTo(map);
  for (const stop of data.stops) {
    L.circleMarker([stop.lat, stop.lng], {
      radius: 8,
      color: "#5B2BD6",
      weight: 3,
      fillColor: "#FFFFFF",
      fillOpacity: 1,
    }).addTo(map);
  }
  map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });

  return () => {
    map.remove();
  };
}

// Draws the trip with whichever map service is chosen. Returns a way to tidy up, if one is needed.
async function drawRoute(
  provider: MapProvider,
  apiKey: string | null,
  element: HTMLElement,
  data: TripMapData,
): Promise<(() => void) | undefined> {
  if (provider === "google") {
    if (!apiKey) return undefined;
    await loadGoogleMaps(apiKey);
    await drawGoogleRoute(element, data);
    return undefined;
  }
  return drawOpenStreetMapRoute(element, data);
}

// A map of one trip. Nothing is sent to the map service until the person asks to see the map.
export function RouteMap({ data }: { data: TripMapData }) {
  const { mapProvider: provider, googleMapsApiKey: apiKey } = publicEnv;
  const available = provider === "osm" || apiKey !== null;
  const container = useRef<HTMLDivElement>(null);
  const [requested, setRequested] = useState(false);
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    const element = container.current;
    if (!requested || !available || !element) return undefined;

    let cancelled = false;
    let tidyUp: (() => void) | undefined;
    const stopListening = onMapsAuthFailure(() => {
      if (!cancelled) setStatus("failed");
    });

    drawRoute(provider, apiKey, element, data)
      .then((dispose) => {
        if (cancelled) {
          dispose?.();
          return;
        }
        tidyUp = dispose;
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });

    return () => {
      cancelled = true;
      stopListening();
      tidyUp?.();
    };
  }, [requested, available, provider, apiKey, data]);

  return (
    <section
      aria-labelledby="map-heading"
      className="rounded-card border border-line-mid p-4"
    >
      <h2 id="map-heading" className="text-xs font-bold text-primary-deep">
        MAP
      </h2>

      {!available && (
        <p className="mt-1 text-[13px] text-muted">
          The map is not available right now.
        </p>
      )}

      {available && !requested && (
        <button
          type="button"
          onClick={() => {
            setRequested(true);
            setStatus("loading");
          }}
          className="mt-2 flex min-h-11 w-full items-center justify-center rounded-field bg-primary-light text-sm font-bold text-primary"
        >
          Show map
        </button>
      )}

      {available && requested && (
        <div
          ref={container}
          role="region"
          aria-label="Map of the trip"
          className="mt-3 h-64 w-full overflow-hidden rounded-chip bg-primary-light"
        />
      )}

      {status === "loading" && (
        <p role="status" className="mt-2 text-[13px] text-muted">
          Loading the map...
        </p>
      )}
      {status === "failed" && (
        <p role="alert" className="mt-2 text-[13px] text-muted">
          The map could not load. The list below still shows the way.
        </p>
      )}

      <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5 text-[13px] font-semibold">
        {data.stops.map((stop, index) => (
          <li key={`${index}-${stop.label}`}>{stop.label}</li>
        ))}
      </ol>

      <p className="mt-2 text-[13px] leading-normal text-muted">
        {`Straight lines between stops, not the exact road. Showing the map contacts ${PROVIDER_NAMES[provider]}.`}{" "}
        <Link href="/privacy" className="font-semibold text-primary underline">
          Privacy notice
        </Link>
      </p>
    </section>
  );
}
