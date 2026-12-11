import type { AddressSuggestion } from "./address-search";
import type { PlaceMatch } from "./places";

// One line in the suggestion list: a stop we know, or an address from the address search.
export type SuggestionOption =
  | { kind: "stop"; key: string; place: PlaceMatch }
  | { kind: "address"; key: string; suggestion: AddressSuggestion };

// Our own stops come first, then addresses, so the places we can actually give routes for are on top.
export function buildOptions(
  places: readonly PlaceMatch[],
  addresses: readonly AddressSuggestion[],
): SuggestionOption[] {
  return [
    ...places.map((place) => ({
      kind: "stop" as const,
      key: `stop-${place.id}`,
      place,
    })),
    ...addresses.map((suggestion) => ({
      kind: "address" as const,
      key: `address-${suggestion.id}`,
      suggestion,
    })),
  ];
}

// Moves the highlighted line with the arrow keys. It wraps round, and is -1 when nothing is highlighted.
export function stepActive(
  active: number,
  count: number,
  direction: "down" | "up",
): number {
  if (count <= 0) return -1;
  if (direction === "down") return active + 1 >= count ? 0 : active + 1;
  return active <= 0 ? count - 1 : active - 1;
}
