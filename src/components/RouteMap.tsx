"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { publicEnv, type MapProvider } from "@/lib/env";
import {
  loadGoogleMaps,
  MapsLoadError,
  onMapsAuthFailure,
} from "@/lib/google-maps-loader";
import type { Fix } from "@/lib/location-tracker";
import { pixelsToMeters } from "@/lib/map-scale";
import type { TripMapData } from "@/lib/trip-map";

type Status = "idle" | "loading" | "ready" | "failed";

// Why a map failed, in words a visitor can use. The exact technical reason goes to the browser's console.
type Failure = "key" | "network" | "other";

const FAILURE_MESSAGES: Record<Failure, string> = {
  key: "The map service did not accept our key, so the map cannot load. The list below still shows the way.",
  network:
    "We could not reach the map service. Check your connection and try again. The list below still shows the way.",
  other: "The map could not load. The list below still shows the way.",
};

// A short description of an error for the console. It is only the error's own name and message.
function describeError(error: unknown): string {
  return error instanceof Error
    ? `${error.name}: ${error.message}`
    : "unknown error";
}

type Target = { lat: number; lng: number };

// What a drawn map lets the screen do afterwards: show where the person is and which way to go,
// and take the map away again.
type MapHandle = {
  provider: MapProvider;
  update: (you: Fix | null, goingTo: Target | null) => void;
  dispose: () => void;
};

const PROVIDER_NAMES: Record<MapProvider, string> = {
  osm: "OpenStreetMap",
  google: "Google",
};

// The "how sure we are" circle is only drawn when it is small enough to be useful.
const MAX_CIRCLE_METERS = 500;

// How big the blue dot is on the screen, in pixels, on the Google map.
const YOU_DOT_PIXELS = 8;

// Draws the trip on a Google map: a purple line, and a dot at every stop.
async function drawGoogleRoute(
  element: HTMLElement,
  data: TripMapData,
): Promise<MapHandle> {
  const map = new google.maps.Map(element, {
    center: data.path[0],
    zoom: 14,
    disableDefaultUI: true, // switch off every button, then bring back only the zoom control
    zoomControl: true,
    gestureHandling: "cooperative", // one finger scrolls the page, two fingers move the map
    clickableIcons: false, // no pop-ups for shops and landmarks
  });

  new google.maps.Polyline({
    map,
    path: data.path,
    strokeColor: "#5B2BD6",
    strokeOpacity: 0.9,
    strokeWeight: 5,
  });

  const bounds = new google.maps.LatLngBounds();
  for (const stop of data.stops) {
    new google.maps.Circle({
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

  // Everything about the person is kept together, so it can be cleared and redrawn on every update.
  const youShapes: (google.maps.Circle | google.maps.Polyline)[] = [];
  let youDot: google.maps.Circle | null = null;
  let youLat = 0;
  let framedFor = ""; // which target the map was last zoomed to show

  // The blue dot is a circle measured in metres, so it is resized when the zoom changes to stay the same size on the screen.
  const resizeDot = () =>
    youDot?.setRadius(
      pixelsToMeters(YOU_DOT_PIXELS, map.getZoom() ?? 14, youLat),
    );
  const zoomListener = map.addListener("zoom_changed", resizeDot);

  function clearYou() {
    for (const shape of youShapes) shape.setMap(null);
    youShapes.length = 0;
    youDot = null;
  }

  return {
    provider: "google",
    update(you, goingTo) {
      clearYou();
      if (!you) {
        framedFor = "";
        return;
      }
      youLat = you.lat;

      // How sure the phone is, as a pale circle, when that is small enough to mean something.
      if (you.accuracy <= MAX_CIRCLE_METERS) {
        youShapes.push(
          new google.maps.Circle({
            map,
            center: you,
            radius: you.accuracy,
            strokeColor: "#2563EB",
            strokeOpacity: 0.6,
            strokeWeight: 1,
            fillColor: "#2563EB",
            fillOpacity: 0.12,
            clickable: false,
          }),
        );
      }

      // A dashed line from the person to the next stop: the way to go. Google draws dashes by
      // repeating a small mark along an invisible line.
      if (goingTo) {
        youShapes.push(
          new google.maps.Polyline({
            map,
            path: [{ lat: you.lat, lng: you.lng }, goingTo],
            strokeOpacity: 0,
            clickable: false,
            icons: [
              {
                icon: {
                  path: "M 0,-1 0,1",
                  strokeOpacity: 1,
                  strokeColor: "#2563EB",
                  scale: 3,
                },
                offset: "0",
                repeat: "14px",
              },
            ],
          }),
        );
      }

      // The person, as a blue dot.
      youDot = new google.maps.Circle({
        map,
        center: you,
        radius: pixelsToMeters(YOU_DOT_PIXELS, map.getZoom() ?? 14, you.lat),
        strokeColor: "#FFFFFF",
        strokeWeight: 3,
        fillColor: "#2563EB",
        fillOpacity: 1,
        clickable: false,
        zIndex: 10,
      });
      youShapes.push(youDot);

      // Zoom to show the person and the next stop together, once for each new stop, so the map
      // never fights the person's own panning on every position update.
      const key = goingTo ? `${goingTo.lat},${goingTo.lng}` : "none";
      if (framedFor !== key) {
        framedFor = key;
        if (goingTo) {
          const both = new google.maps.LatLngBounds();
          both.extend({ lat: you.lat, lng: you.lng });
          both.extend(goingTo);
          map.fitBounds(both, 50);
          // Two points close together would zoom in far too much, so step back to street level.
          google.maps.event.addListenerOnce(map, "idle", () => {
            if ((map.getZoom() ?? 0) > 17) map.setZoom(17);
          });
        } else {
          map.setCenter({ lat: you.lat, lng: you.lng });
        }
      }
    },
    dispose() {
      zoomListener.remove();
      clearYou();
    },
  };
}

// Draws the same picture on an OpenStreetMap map, using the Leaflet library. Leaflet is only
// fetched when the map is asked for. The handle it returns can also show where the person is.
async function drawOpenStreetMapRoute(
  element: HTMLElement,
  data: TripMapData,
): Promise<MapHandle> {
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

  // Everything about the person lives on its own layer, so it can be cleared and redrawn on every update.
  const youLayer = L.layerGroup().addTo(map);
  let framedFor = ""; // which target the map was last zoomed to show

  return {
    provider: "osm",
    update(you, goingTo) {
      youLayer.clearLayers();
      if (!you) {
        framedFor = "";
        return;
      }

      // How sure the phone is, as a pale circle, when that is small enough to mean something.
      if (you.accuracy <= MAX_CIRCLE_METERS) {
        L.circle([you.lat, you.lng], {
          radius: you.accuracy,
          color: "#2563EB",
          weight: 1,
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(youLayer);
      }

      // A dashed line from the person to the next stop: the way to go.
      if (goingTo) {
        L.polyline(
          [L.latLng(you.lat, you.lng), L.latLng(goingTo.lat, goingTo.lng)],
          {
            color: "#2563EB",
            weight: 3,
            opacity: 0.9,
            dashArray: "6 8",
            interactive: false,
          },
        ).addTo(youLayer);
      }

      // The person, as a blue dot.
      L.circleMarker([you.lat, you.lng], {
        radius: 7,
        color: "#FFFFFF",
        weight: 3,
        fillColor: "#2563EB",
        fillOpacity: 1,
        interactive: false,
      }).addTo(youLayer);

      // Zoom to show the person and the next stop together, once for each new stop, so the map
      // never fights the person's own panning on every position update.
      const key = goingTo ? `${goingTo.lat},${goingTo.lng}` : "none";
      if (framedFor !== key) {
        framedFor = key;
        const both = [
          L.latLng(you.lat, you.lng),
          ...(goingTo ? [L.latLng(goingTo.lat, goingTo.lng)] : []),
        ];
        map.fitBounds(L.latLngBounds(both), { padding: [50, 50], maxZoom: 17 });
      }
    },
    dispose() {
      map.remove();
    },
  };
}

// Draws the trip with whichever map service is chosen, and returns a handle to update or remove it.
async function drawRoute(
  provider: MapProvider,
  apiKey: string | null,
  element: HTMLElement,
  data: TripMapData,
): Promise<MapHandle | undefined> {
  if (provider === "google") {
    if (!apiKey) return undefined;
    try {
      await loadGoogleMaps(apiKey);
      return await drawGoogleRoute(element, data);
    } catch (error) {
      console.warn(
        "Google Maps could not load for this route; using OpenStreetMap instead.",
        describeError(error),
      );
      return drawOpenStreetMapRoute(element, data);
    }
  }
  return drawOpenStreetMapRoute(element, data);
}

type RouteMapProps = {
  data: TripMapData;
  // Where the person is right now, if they chose to be followed, and the stop they are heading for.
  you?: Fix | null;
  goingTo?: Target | null;
};

// A map of one trip. Nothing is sent to the map service until the person asks to see the map.
export function RouteMap({ data, you = null, goingTo = null }: RouteMapProps) {
  const { mapProvider: provider, googleMapsApiKey: apiKey } = publicEnv;
  const available = provider === "osm" || apiKey !== null;
  const container = useRef<HTMLDivElement>(null);
  const drawn = useRef<MapHandle | null>(null);
  const latest = useRef<{ you: Fix | null; goingTo: Target | null }>({
    you,
    goingTo,
  });
  const [requested, setRequested] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [failure, setFailure] = useState<Failure>("other");
  const [drawnProvider, setDrawnProvider] = useState<MapProvider | null>(null);

  // Tells the drawn map where the person is, every time that changes.
  useEffect(() => {
    latest.current = { you, goingTo };
    drawn.current?.update(you, goingTo);
  }, [you, goingTo]);

  useEffect(() => {
    const element = container.current;
    if (!requested || !available || !element) return undefined;

    let cancelled = false;
    let handle: MapHandle | undefined;
    const stopListening = onMapsAuthFailure(() => {
      if (cancelled) return;
      setFailure("key");
      setStatus("failed");
    });

    drawRoute(provider, apiKey, element, data)
      .then((created) => {
        if (cancelled) {
          created?.dispose();
          return;
        }
        handle = created;
        drawn.current = created ?? null;
        setDrawnProvider(created?.provider ?? null);
        // The person may already have been found while the map was loading.
        created?.update(latest.current.you, latest.current.goingTo);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("The map could not load.", describeError(error));
        setFailure(error instanceof MapsLoadError ? "network" : "other");
        setStatus("failed");
      });

    return () => {
      cancelled = true;
      stopListening();
      handle?.dispose();
      drawn.current = null;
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
        <>
          <p
            role="alert"
            className="mt-2 text-[13px] leading-normal text-muted"
          >
            {FAILURE_MESSAGES[failure]}
          </p>
          <button
            type="button"
            onClick={() => {
              setRequested(false);
              setStatus("idle");
            }}
            className="mt-2 flex min-h-11 w-full items-center justify-center rounded-field bg-primary-light text-sm font-bold text-primary"
          >
            Try again
          </button>
        </>
      )}
      {status === "ready" && drawnProvider !== null && (
        <div className="mt-2 text-[13px] text-muted">
          {drawnProvider !== provider && (
            <p role="status">
              Google Maps could not load, so this map is using OpenStreetMap.
            </p>
          )}
          {you && (
            <p>The blue dot is you. The dashed line points to the next stop.</p>
          )}
        </div>
      )}

      <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5 text-[13px] font-semibold">
        {data.stops.map((stop, index) => (
          <li key={`${index}-${stop.label}`}>{stop.label}</li>
        ))}
      </ol>

      <p className="mt-2 text-[13px] leading-normal text-muted">
        {`Straight lines between stops, not the exact road. Showing the map contacts ${PROVIDER_NAMES[drawnProvider ?? provider]}.`}{" "}
        <Link href="/privacy" className="font-semibold text-primary underline">
          Privacy notice
        </Link>
      </p>
    </section>
  );
}
