// Whether this phone shares its trips (src/lib/trip-trace.ts). Asked once, the first time the rider
// uses step-by-step directions, and changeable at any time on the directions and privacy screens.
// Nothing is shared until the rider says yes.

export type TripSharing = "yes" | "no" | "unasked";

export const TRIP_SHARING_KEY = "danfo-padi:share-trips";
const CHANGE_EVENT = "dp-trip-sharing-change";

type Store = Pick<Storage, "getItem" | "setItem">;

// Used only if the browser will not save the answer (private browsing), until the page closes.
let unsaved: TripSharing | null = null;

export function parseTripSharing(value: string | null): TripSharing {
  return value === "yes" || value === "no" ? value : "unasked";
}

const browserStore = (): Store | undefined =>
  typeof window === "undefined" ? undefined : window.localStorage;

export function readTripSharing(store: Store | undefined = browserStore()): TripSharing {
  try {
    if (!store) return unsaved ?? "unasked";
    return parseTripSharing(store.getItem(TRIP_SHARING_KEY));
  } catch {
    return unsaved ?? "unasked";
  }
}

export function setTripSharing(
  answer: "yes" | "no",
  store: Store | undefined = browserStore(),
): void {
  try {
    store?.setItem(TRIP_SHARING_KEY, answer);
    unsaved = null;
  } catch {
    unsaved = answer;
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Tells a screen when the answer changes, here or in another tab.
export function subscribeToTripSharing(onChange: () => void): () => void {
  const onStorage = (event: Event) => {
    const key = (event as StorageEvent).key;
    if (key === null || key === TRIP_SHARING_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
