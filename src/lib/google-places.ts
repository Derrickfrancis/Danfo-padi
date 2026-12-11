import type { PlacesApi } from "./address-search";
import { loadGoogleMaps } from "./google-maps-loader";
import type { GeocoderApi } from "./reverse-geocode";

// Fetches the two extra pieces of Google's code that address search and the address lookup need.
// Each is fetched once, and only when first used, so nothing contacts Google before then.
let placesPromise: Promise<PlacesApi> | null = null;
let geocoderPromise: Promise<GeocoderApi> | null = null;

export function loadPlacesApi(apiKey: string): Promise<PlacesApi> {
  if (!placesPromise) {
    placesPromise = loadGoogleMaps(apiKey)
      .then(
        async () =>
          (await google.maps.importLibrary("places")) as unknown as PlacesApi,
      )
      .catch((error: unknown) => {
        placesPromise = null; // so a later try can start again
        throw error;
      });
  }
  return placesPromise;
}

export function loadGeocoder(apiKey: string): Promise<GeocoderApi> {
  if (!geocoderPromise) {
    geocoderPromise = loadGoogleMaps(apiKey)
      .then(async () => {
        const library = (await google.maps.importLibrary(
          "geocoding",
        )) as unknown as { Geocoder: new () => GeocoderApi };
        return new library.Geocoder();
      })
      .catch((error: unknown) => {
        geocoderPromise = null;
        throw error;
      });
  }
  return geocoderPromise;
}
