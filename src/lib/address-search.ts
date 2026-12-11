import { LAGOS_BOUNDS } from "./api";
import { isInsideLagos, roundPin } from "./pin";

// Cost and privacy controls: we never search for fewer than this many characters (not counting spaces), and never send
// more than this many. Every search is something Google may bill for and sees what was typed.
export const MIN_ADDRESS_CHARS = 3;
export const MAX_ADDRESS_CHARS = 100;
const MAX_SUGGESTIONS = 5;
const MAX_LABEL_CHARS = 200;

// Cleans what was typed before it is sent anywhere: control characters and repeated spaces go,
// it is cut to a sensible length, and too-short searches are not made at all.
export function cleanAddressQuery(text: string): string | null {
  const cleaned = text
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_ADDRESS_CHARS)
    .trim();
  // Spaces do not count towards the minimum, so "a b" is still too short.
  return cleaned.replace(/\s/g, "").length >= MIN_ADDRESS_CHARS
    ? cleaned
    : null;
}

export type AddressSuggestion = { id: string; main: string; secondary: string };
export type ResolvedAddress = { label: string; lat: number; lng: number };

type PredictionLike = {
  placeId: string;
  text: { text: string };
  mainText?: { text: string } | null;
  secondaryText?: { text: string } | null;
  toPlace(): PlaceLike;
};

type PlaceLike = {
  fetchFields(request: { fields: string[] }): Promise<unknown>;
  location?: { lat(): number; lng(): number } | null;
  formattedAddress?: string | null;
};

// The small part of Google's Places library that we use. Describing it here keeps our code from
// depending on the library's full typings, and lets the tests use a pretend one.
export type PlacesApi = {
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions(request: {
      input: string;
      sessionToken: unknown;
      includedRegionCodes: string[];
      locationRestriction: {
        north: number;
        south: number;
        east: number;
        west: number;
      };
      language: string;
    }): Promise<{ suggestions: { placePrediction: PredictionLike | null }[] }>;
  };
  AutocompleteSessionToken: new () => unknown;
};

const clip = (text: string) => text.slice(0, MAX_LABEL_CHARS);

// Searches for addresses and landmarks in Lagos. One "session" runs from the first letters typed to
// the moment a suggestion is chosen: Google groups the typing into a single charge that way.
export function createAddressSearch(places: PlacesApi) {
  let token = new places.AutocompleteSessionToken();
  const held = new Map<string, PredictionLike>();

  return {
    async suggest(input: string): Promise<AddressSuggestion[]> {
      const query = cleanAddressQuery(input);
      if (query === null) return [];

      const { suggestions } =
        await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          sessionToken: token,
          includedRegionCodes: ["ng"], // Nigeria only
          locationRestriction: {
            north: LAGOS_BOUNDS.maxLat,
            south: LAGOS_BOUNDS.minLat,
            east: LAGOS_BOUNDS.maxLng,
            west: LAGOS_BOUNDS.minLng,
          },
          language: "en",
        });

      held.clear();
      const result: AddressSuggestion[] = [];
      for (const suggestion of suggestions) {
        const prediction = suggestion.placePrediction;
        if (!prediction || !prediction.placeId) continue;
        held.set(prediction.placeId, prediction);
        result.push({
          id: prediction.placeId,
          main: clip(prediction.mainText?.text ?? prediction.text.text),
          secondary: clip(prediction.secondaryText?.text ?? ""),
        });
        if (result.length === MAX_SUGGESTIONS) break;
      }
      return result;
    },

    // Finds the exact spot for a suggestion the person chose, or nothing if it cannot be used.
    async resolve(id: string): Promise<ResolvedAddress | null> {
      const prediction = held.get(id);
      if (!prediction) return null;

      const place = prediction.toPlace();
      // Only the two fields we need are asked for, because each kind of detail can be billed.
      await place.fetchFields({ fields: ["location", "formattedAddress"] });

      // Fetching the details ends the session, so the next search starts a new one.
      token = new places.AutocompleteSessionToken();
      held.clear();

      const location = place.location;
      if (!location) return null;
      const point = roundPin({ lat: location.lat(), lng: location.lng() });
      if (!isInsideLagos(point)) return null;

      return {
        label: clip(place.formattedAddress ?? prediction.text.text),
        lat: point.lat,
        lng: point.lng,
      };
    },
  };
}
