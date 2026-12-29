"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { BottomNav } from "@/components/BottomNav";
import {
  DotIcon,
  HelpIcon,
  MapIcon,
  PinIcon,
  TargetIcon,
} from "@/components/Icons";
import { MapPicker } from "@/components/MapPicker";
import { PlaceField } from "@/components/PlaceField";
import { useT } from "@/hooks/useLanguage";
import { useRecentPlaces } from "@/hooks/useRecentPlaces";
import type { ResolvedAddress } from "@/lib/address-search";
import { LAGOS_BOUNDS } from "@/lib/api";
import { publicEnv } from "@/lib/env";
import { distanceMeters, type Point } from "@/lib/geo";
import { loadGeocoder, loadPlacesApi } from "@/lib/google-places";
import type { MessageKey } from "@/lib/messages";
import type { PickerStop } from "@/lib/pin";
import type { GeocoderApi } from "@/lib/reverse-geocode";
import type { PlaceMatch } from "@/lib/places";
import { rememberPlaces } from "@/lib/recent-places-store";
import { roughDistance } from "@/lib/coverage";
import {
  addressFor,
  closestStop,
  nearbyAddressFor,
  type NearbyPlacesApi,
} from "@/lib/reverse-geocode";
import { primaryButton } from "@/lib/ui";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
type LocateStatus =
  | "idle"
  | "finding"
  | "found"
  | "denied"
  | "unsupported"
  | "outside";

// A place the person has picked: a spot on the map to search from, and the suggestion it
// came from (or nothing, when it is their own location, an address, or a spot they pinned on the map).
type Chosen = { lat: number; lng: number; place: PlaceMatch | null };

const HINTS: Record<Exclude<LocateStatus, "found">, MessageKey> = {
  idle: "home.hint.idle",
  finding: "home.hint.finding",
  denied: "home.hint.denied",
  unsupported: "home.hint.unsupported",
  outside: "home.hint.outside",
};

const roundButton =
  "flex h-11 w-11 flex-none items-center justify-center rounded-pill border-0 bg-primary-light text-accent";

function toChosen(place: PlaceMatch): Chosen {
  return { lat: place.lat, lng: place.lng, place };
}

function isInsideLagos(lat: number, lng: number): boolean {
  return (
    lat >= LAGOS_BOUNDS.minLat &&
    lat <= LAGOS_BOUNDS.maxLat &&
    lng >= LAGOS_BOUNDS.minLng &&
    lng <= LAGOS_BOUNDS.maxLng
  );
}

// Rounds to 3 decimal places, about 100 metres. Addresses are saved in browser
// history and server logs, so we do not put an exact position in one.
function roundForPrivacy(value: number): number {
  return Math.round(value * 1000) / 1000;
}

// A phone's first position is often rough (from wifi or cell towers) and sharpens as GPS locks on.
// So we keep listening for a while, keep the most exact reading, and stop early once it is this good.
const GOOD_FIX_METERS = 15;
const REFINE_FOR_MS = 12000;
// Look the address up again only if the position has moved at least this far since the last lookup.
const READDRESS_METERS = 10;

export function HomeScreen({ stops }: { stops: PickerStop[] }) {
  const router = useRouter();
  const t = useT();
  const recentPlaces = useRecentPlaces();
  const [fromText, setFromText] = useState("");
  const [from, setFrom] = useState<Chosen | null>(null);
  const [toText, setToText] = useState("");
  const [to, setTo] = useState<Chosen | null>(null);
  const [status, setStatus] = useState<LocateStatus>("idle");
  // The bus stop closest to you, told to you after the target icon finds where you are.
  const [nearby, setNearby] = useState<{ name: string; meters: number } | null>(
    null,
  );
  // Which box the map is open for, if any.
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  // Numbers each "find me" request, so an old answer can never overwrite something typed since.
  const lookup = useRef(0);
  // Stops listening to the phone's position, if we still are.
  const stopWatching = useRef<(() => void) | null>(null);

  function cancelLookup() {
    lookup.current += 1;
    stopWatching.current?.();
    setNearby(null);
  }

  // Leaving the screen stops the GPS, which also saves battery.
  useEffect(() => () => stopWatching.current?.(), []);

  // Google's address lookup, when the app uses Google. It starts loading the moment the target icon
  // is tapped, while the phone is still finding you, so the address is not kept waiting for it.
  function geocoderFor(): Promise<GeocoderApi> | null {
    const { mapProvider, googleMapsApiKey } = publicEnv;
    if (mapProvider !== "google" || googleMapsApiKey === null) return null;
    const loading = loadGeocoder(googleMapsApiKey);
    loading.catch(() => {}); // a failure is handled where the address is looked up
    return loading;
  }

  // The address of the nearest place, from Google Places, for when the address lookup gives nothing
  // (for example if the key may not use Google's Geocoding API). Loaded only when needed.
  async function nearbyAddress(here: Point): Promise<string | null> {
    const { mapProvider, googleMapsApiKey } = publicEnv;
    if (mapProvider !== "google" || googleMapsApiKey === null) return null;
    try {
      const places = (await loadPlacesApi(googleMapsApiKey)) as unknown as NearbyPlacesApi;
      return await nearbyAddressFor(places, here);
    } catch {
      return null;
    }
  }

  // Looks up the street address for a position and puts it in the box. The position is sent to
  // Google only because the person tapped the target icon. First Google's address lookup; if that
  // gives nothing, the address of the nearest place. The box never shows numbers: if both fail, it
  // says "My location", unless an address is already showing.
  async function findAddress(
    geocoder: Promise<GeocoderApi> | null,
    here: Point,
    isCurrent: () => boolean,
    hasAddress: () => boolean,
    showAddress: (label: string) => void,
  ) {
    let address: string | null = null;
    try {
      if (geocoder) address = await addressFor(await geocoder, here);
    } catch {
      address = null;
    }
    if (address === null && isCurrent()) address = await nearbyAddress(here);
    if (!isCurrent()) return;
    if (address) showAddress(address);
    else if (!hasAddress()) showAddress(t("picker.myLocation"));
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    stopWatching.current?.();
    setStatus("finding");
    setFromText("");
    setFrom(null);
    const mine = ++lookup.current;
    const geocoder = geocoderFor();
    let bestAccuracy = Infinity;
    let best: Point | null = null;
    let addressed: Point | null = null;
    let addressTicket = 0;
    let labelled = false;
    let done = false;

    const lookUpAddress = (here: Point) => {
      if (addressed && distanceMeters(addressed, here) < READDRESS_METERS) return;
      addressed = here;
      // Only the newest lookup may fill the box, so a slow earlier answer cannot overwrite it.
      const ticket = ++addressTicket;
      void findAddress(
        geocoder,
        here,
        () => lookup.current === mine && ticket === addressTicket,
        () => labelled,
        (label) => {
          labelled = true;
          setFromText(label);
          setStatus("found");
        },
      );
    };

    const stop = () => {
      done = true;
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      if (stopWatching.current === stop) stopWatching.current = null;
    };
    // Settles on the best reading: its address is looked up once more if it has moved.
    const finish = () => {
      stop();
      if (lookup.current === mine && best) lookUpAddress(best);
    };

    const onPosition = (pos: GeolocationPosition) => {
      if (done) return;
      if (lookup.current !== mine) return stop();
      // Only a sharper reading than the one we have replaces it.
      if (pos.coords.accuracy >= bestAccuracy) return;
      const lat = roundForPrivacy(pos.coords.latitude);
      const lng = roundForPrivacy(pos.coords.longitude);
      if (!isInsideLagos(lat, lng)) {
        stop();
        setStatus("outside");
        return;
      }
      // The box shows exactly where you are, not a stop: the street address, once Google finds it.
      // The search starts from your own position and walks you to a stop. What goes in the address
      // of the results page is the rounded position.
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const first = best === null;
      best = here;
      bestAccuracy = pos.coords.accuracy;
      setNearby(closestStop(here, stops));
      setFrom({ lat, lng, place: null });
      // The first reading gets an address straight away, so you are not left waiting. Later,
      // sharper readings update it when the search settles.
      if (first) lookUpAddress(here);
      if (pos.coords.accuracy <= GOOD_FIX_METERS) finish();
    };

    // A quick, rough first reading (from wifi or the phone network), usually within a second, so the
    // address can be looked up at once. GPS then sharpens it below. Its errors are ignored: the GPS
    // search reports a refusal.
    navigator.geolocation.getCurrentPosition(onPosition, () => {}, {
      enableHighAccuracy: false,
      timeout: 5000,
      maximumAge: 10000,
    });
    const watchId = navigator.geolocation.watchPosition(
      onPosition,
      () => {
        // A failure after a good reading just ends the search: we keep what we have.
        if (lookup.current !== mine) return stop();
        if (best) return finish();
        stop();
        setStatus("denied");
      },
      // maximumAge 0: never reuse an old position from before you moved.
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
    const timer = setTimeout(finish, REFINE_FOR_MS);
    stopWatching.current = stop;
  }

  // Typing again undoes the choice, so the box can never say one thing and mean another.
  function changeFrom(text: string) {
    cancelLookup();
    setFromText(text);
    setFrom(null);
    setStatus("idle");
  }

  function pickFrom(place: PlaceMatch) {
    cancelLookup();
    setFromText(place.name);
    setFrom(toChosen(place));
    setStatus("idle");
  }

  function pickFromAddress(address: ResolvedAddress) {
    cancelLookup();
    setFromText(address.label);
    setFrom({ lat: address.lat, lng: address.lng, place: null });
    setStatus("idle");
  }

  function changeTo(text: string) {
    setToText(text);
    setTo(null);
  }

  function pickTo(place: PlaceMatch) {
    setToText(place.name);
    setTo(toChosen(place));
  }

  function pickToAddress(address: ResolvedAddress) {
    setToText(address.label);
    setTo({ lat: address.lat, lng: address.lng, place: null });
  }

  // A spot chosen on the map. It is not a named stop, so it is never saved as a recent place.
  function confirmPin(point: Point) {
    if (picking === "from") {
      cancelLookup();
      setFromText(t("home.pinned"));
      setFrom({ lat: point.lat, lng: point.lng, place: null });
      setStatus("idle");
    } else if (picking === "to") {
      setToText(t("home.pinned"));
      setTo({ lat: point.lat, lng: point.lng, place: null });
    }
    setPicking(null);
  }

  function findRoutes(e: FormEvent) {
    e.preventDefault();
    if (!from || !to) return;

    // Remember the named places that were searched, with the destination last so it is newest.
    // Your own location, addresses and pinned spots are never kept, only stops from our list.
    rememberPlaces(
      [from.place, to.place].filter(
        (place): place is PlaceMatch => place !== null,
      ),
    );

    const q = new URLSearchParams({
      olat: String(from.lat),
      olng: String(from.lng),
      dlat: String(to.lat),
      dlng: String(to.lng),
    });
    router.push(`/routes?${q.toString()}`);
  }

  const typedButNotPicked =
    (fromText.trim() !== "" && !from) || (toText.trim() !== "" && !to);
  const hint =
    status === "found"
      ? nearby !== null
        ? t("home.closestStop", {
            stop: nearby.name,
            distance: roughDistance(nearby.meters),
          })
        : ""
      : status !== "idle"
        ? t(HINTS[status])
        : typedButNotPicked
          ? t("home.hint.pick")
          : t(HINTS.idle);

  return (
    <AppShell fitScreen>
      <form id="route-search" onSubmit={findRoutes} className="flex-none">
        <div className="rounded-b-sheet bg-primary px-6 pt-safe pb-[22px] text-white">
          <div className="flex items-center justify-between">
            <Logo variant="onPurple" height={30} />
            <div className="flex items-center gap-2">
              <Link
                href="/help"
                title={t("help.open")}
                className="flex h-11 flex-none items-center gap-1.5 rounded-pill bg-surface pr-4 pl-3 text-sm font-extrabold text-accent shadow-sm transition-colors hover:bg-primary-light"
              >
                <HelpIcon size={20} strokeWidth={2.2} />
                {t("nav.help")}
              </Link>
              <ThemeToggle />
            </div>
          </div>
          <h1 className="mt-4 mb-[18px] text-[28px] leading-[1.2] font-extrabold">
            {t("home.title")}
          </h1>

          <div className="rounded-card bg-surface py-1 pr-2 pl-4 text-ink">
            <PlaceField
              label={t("home.from")}
              placeholder={t("home.from")}
              icon={<DotIcon className="flex-none" />}
              text={fromText}
              isChosen={from !== null}
              onTextChange={changeFrom}
              onPick={pickFrom}
              onPickAddress={pickFromAddress}
              trailing={
                <>
                  <button
                    type="button"
                    className={roundButton}
                    aria-label={t("home.pickFromMap")}
                    onClick={() => setPicking("from")}
                  >
                    <MapIcon />
                  </button>
                  <button
                    type="button"
                    className={roundButton}
                    aria-label={t("home.useLocation")}
                    onClick={locate}
                  >
                    <TargetIcon />
                  </button>
                </>
              }
            />
            <div className="mr-2 h-px bg-line-mid" />
            <PlaceField
              label={t("home.to")}
              placeholder={t("home.to")}
              icon={<PinIcon className="flex-none" />}
              text={toText}
              isChosen={to !== null}
              onTextChange={changeTo}
              onPick={pickTo}
              onPickAddress={pickToAddress}
              trailing={
                <button
                  type="button"
                  className={roundButton}
                  aria-label={t("home.pickToMap")}
                  onClick={() => setPicking("to")}
                >
                  <MapIcon />
                </button>
              }
            />
          </div>

          <p
            className="mt-3 min-h-[1.3em] text-[13px] font-semibold"
            role="status"
            aria-live="polite"
          >
            {hint}
          </p>
        </div>
      </form>

      {/* Only this part scrolls, so the search box and the bottom bar always stay in view. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        <button
          type="submit"
          form="route-search"
          className={primaryButton}
          disabled={!from || !to}
        >
          {t("home.findRoutes")}
        </button>

        {recentPlaces.length > 0 && (
          <>
            <h2 className="mt-1 text-sm font-bold text-muted">
              {t("home.recent")}
            </h2>
            <ul className="flex flex-col gap-3.5">
              {recentPlaces.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-3.5 border-0 bg-transparent p-0 text-left text-base font-semibold"
                    onClick={() => pickTo(place)}
                  >
                    <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-primary-light text-accent">
                      <PinIcon />
                    </span>
                    {place.name}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <BottomNav />

      {picking !== null && (
        <MapPicker
          title={
            picking === "from" ? t("home.mapFrom") : t("home.mapTo")
          }
          stops={stops}
          initial={picking === "from" ? from : (to ?? from)}
          onConfirm={confirmPin}
          onCancel={() => setPicking(null)}
        />
      )}
    </AppShell>
  );
}
