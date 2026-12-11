import "leaflet/dist/leaflet.css";
import type { MapProvider } from "@/lib/env";
import type { Point } from "@/lib/geo";
import { loadGoogleMaps } from "@/lib/google-maps-loader";
import type { Fix } from "@/lib/location-tracker";
import { pixelsToMeters } from "@/lib/map-scale";
import { roundPin, type PickerStop } from "@/lib/pin";

// What the picker screen can ask a map to do, whichever map service draws it.
export type PickerEngine = {
  provider: MapProvider;
  // Shows where the device thinks it is, with a circle for how unsure that is, and zooms to show it.
  showDevice: (fix: Fix) => void;
  dispose: () => void;
};

export type PickerInput = {
  element: HTMLElement; // the box to draw the map in
  start: Point; // where the map opens
  zoom: number; // how close it opens
  stops: readonly PickerStop[]; // every stop we know, drawn as purple dots
  onMove: (center: Point) => void; // called with the middle of the map whenever it stops moving
};

const PURPLE = "#5B2BD6";
const BLUE = "#2563EB";
const STOP_DOT_PIXELS = 6;
const DEVICE_DOT_PIXELS = 7;
const CLOSEST_ZOOM = 17; // never zoom closer than street level when showing the device

// ---------- OpenStreetMap, using Leaflet ----------

async function createLeafletEngine({
  element,
  start,
  zoom,
  stops,
  onMove,
}: PickerInput, signal?: AbortSignal): Promise<PickerEngine> {
  const L = await import("leaflet");
  if (signal?.aborted) {
    throw new DOMException("Map creation was cancelled.", "AbortError");
  }

  const map = L.map(element, { zoomControl: true }).setView(
    [start.lat, start.lng],
    zoom,
  );

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    // OpenStreetMap requires this credit to be visible on the map.
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  }).addTo(map);

  for (const stop of stops) {
    L.circleMarker([stop.lat, stop.lng], {
      radius: STOP_DOT_PIXELS,
      color: PURPLE,
      weight: 2,
      fillColor: PURPLE,
      fillOpacity: 0.85,
      interactive: false,
    }).addTo(map);
  }

  map.on("moveend", () => {
    const middle = map.getCenter();
    onMove(roundPin({ lat: middle.lat, lng: middle.lng }));
  });

  const deviceLayer = L.layerGroup().addTo(map);

  return {
    provider: "osm",
    showDevice(fix) {
      deviceLayer.clearLayers();
      const circle = L.circle([fix.lat, fix.lng], {
        radius: fix.accuracy,
        color: BLUE,
        weight: 1,
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(deviceLayer);
      L.circleMarker([fix.lat, fix.lng], {
        radius: DEVICE_DOT_PIXELS,
        color: "#FFFFFF",
        weight: 2,
        fillColor: BLUE,
        fillOpacity: 1,
        interactive: false,
      }).addTo(deviceLayer);
      map.fitBounds(circle.getBounds(), { maxZoom: CLOSEST_ZOOM });
    },
    dispose() {
      map.remove();
    },
  };
}

// ---------- Google Maps ----------

async function createGoogleEngine(
  apiKey: string,
  { element, start, zoom, stops, onMove }: PickerInput,
  signal?: AbortSignal,
): Promise<PickerEngine> {
  await loadGoogleMaps(apiKey);
  if (signal?.aborted) {
    throw new DOMException("Map creation was cancelled.", "AbortError");
  }

  const map = new google.maps.Map(element, {
    center: start,
    zoom,
    disableDefaultUI: true, // switch off every button, then bring back only the zoom control
    zoomControl: true,
    gestureHandling: "greedy", // the map fills the screen, so one finger moves it
    clickableIcons: false, // no pop-ups for shops and landmarks
  });

  // Dots on a Google map are circles measured in metres, so they are resized whenever the zoom
  // changes, to stay the same size on the screen.
  const sized: { circle: google.maps.Circle; lat: number; pixels: number }[] =
    [];
  const resizeAll = () => {
    const zoomNow = map.getZoom() ?? zoom;
    for (const item of sized)
      item.circle.setRadius(pixelsToMeters(item.pixels, zoomNow, item.lat));
  };
  const addDot = (
    at: Point,
    pixels: number,
    options: google.maps.CircleOptions,
  ) => {
    const circle = new google.maps.Circle({
      ...options,
      map,
      center: at,
      radius: pixelsToMeters(pixels, map.getZoom() ?? zoom, at.lat),
      clickable: false,
    });
    sized.push({ circle, lat: at.lat, pixels });
    return circle;
  };

  for (const stop of stops) {
    addDot(stop, STOP_DOT_PIXELS, {
      strokeColor: PURPLE,
      strokeWeight: 2,
      fillColor: PURPLE,
      fillOpacity: 0.85,
    });
  }

  const zoomListener = map.addListener("zoom_changed", resizeAll);
  const idleListener = map.addListener("idle", () => {
    const middle = map.getCenter();
    if (middle) onMove(roundPin({ lat: middle.lat(), lng: middle.lng() }));
  });

  let accuracyCircle: google.maps.Circle | null = null;
  let deviceDot: {
    circle: google.maps.Circle;
    lat: number;
    pixels: number;
  } | null = null;

  return {
    provider: "google",
    showDevice(fix) {
      accuracyCircle?.setMap(null);
      if (deviceDot) {
        deviceDot.circle.setMap(null);
        sized.splice(sized.indexOf(deviceDot), 1);
      }

      accuracyCircle = new google.maps.Circle({
        map,
        center: fix,
        radius: fix.accuracy,
        strokeColor: BLUE,
        strokeWeight: 1,
        strokeOpacity: 0.6,
        fillColor: BLUE,
        fillOpacity: 0.12,
        clickable: false,
      });
      deviceDot = {
        circle: new google.maps.Circle({
          map,
          center: fix,
          radius: pixelsToMeters(
            DEVICE_DOT_PIXELS,
            map.getZoom() ?? zoom,
            fix.lat,
          ),
          strokeColor: "#FFFFFF",
          strokeWeight: 2,
          fillColor: BLUE,
          fillOpacity: 1,
          clickable: false,
          zIndex: 10,
        }),
        lat: fix.lat,
        pixels: DEVICE_DOT_PIXELS,
      };
      sized.push(deviceDot);

      const bounds = accuracyCircle.getBounds();
      if (bounds) {
        map.fitBounds(bounds);
        // Zooming to a small circle can go far too close, so step back to street level.
        google.maps.event.addListenerOnce(map, "idle", () => {
          if ((map.getZoom() ?? 0) > CLOSEST_ZOOM) map.setZoom(CLOSEST_ZOOM);
        });
      }
    },
    dispose() {
      zoomListener.remove();
      idleListener.remove();
      for (const item of sized) item.circle.setMap(null);
      accuracyCircle?.setMap(null);
    },
  };
}

// Makes the picker's map with whichever service is chosen, or nothing if that service cannot be used.
export async function createPickerEngine(
  provider: MapProvider,
  apiKey: string | null,
  input: PickerInput,
  signal?: AbortSignal,
): Promise<PickerEngine | undefined> {
  if (signal?.aborted) return undefined;

  if (provider === "google") {
    if (!apiKey) return undefined;
    try {
      return await createGoogleEngine(apiKey, input, signal);
    } catch (error) {
      if (signal?.aborted) return undefined;
      console.warn(
        "Google Maps could not load for the picker; using OpenStreetMap instead.",
        error instanceof Error ? `${error.name}: ${error.message}` : error,
      );
      return createLeafletEngine(input, signal);
    }
  }
  return createLeafletEngine(input, signal);
}
