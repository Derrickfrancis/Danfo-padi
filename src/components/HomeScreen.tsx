"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { BottomNav } from "@/components/BottomNav";
import {
  DotIcon,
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
import type { Point } from "@/lib/geo";
import { loadGeocoder } from "@/lib/google-places";
import type { MessageKey } from "@/lib/messages";
import type { PickerStop } from "@/lib/pin";
import type { PlaceMatch } from "@/lib/places";
import { rememberPlaces } from "@/lib/recent-places-store";
import { roughDistance } from "@/lib/coverage";
import { addressFor, closestStop } from "@/lib/reverse-geocode";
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

export function HomeScreen({ stops }: { stops: PickerStop[] }) {
  const router = useRouter();
  const t = useT();
  const recentPlaces = useRecentPlaces();
  const [fromText, setFromText] = useState("");
  const [from, setFrom] = useState<Chosen | null>(null);
  const [toText, setToText] = useState("");
  const [to, setTo] = useState<Chosen | null>(null);
  const [status, setStatus] = useState<LocateStatus>("idle");
  // How sure the phone said it was, in metres, after the target icon was used.
  const [accuracy, setAccuracy] = useState<number | null>(null);
  // The bus stop closest to you, told to you after the target icon finds where you are.
  const [nearby, setNearby] = useState<{ name: string; meters: number } | null>(
    null,
  );
  // Which box the map is open for, if any.
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  // Numbers each "find me" request, so an old answer can never overwrite something typed since.
  const lookup = useRef(0);

  function cancelLookup() {
    lookup.current += 1;
    setAccuracy(null);
    setNearby(null);
  }

  // Looks up the street address for a position, when the app uses Google. The position is sent to
  // Google only because the person tapped the target icon. If anything goes wrong, the box keeps
  // saying "My current location", which still searches from the exact spot.
  async function findAddress(here: Point, mine: number) {
    const { mapProvider, googleMapsApiKey } = publicEnv;
    if (mapProvider !== "google" || googleMapsApiKey === null) return;
    try {
      const geocoder = await loadGeocoder(googleMapsApiKey);
      const address = await addressFor(geocoder, here);
      if (address && lookup.current === mine) setFromText(address);
    } catch {
      // Keep the "My current location" wording.
    }
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setStatus("finding");
    const mine = ++lookup.current;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (lookup.current !== mine) return;
        const lat = roundForPrivacy(pos.coords.latitude);
        const lng = roundForPrivacy(pos.coords.longitude);
        if (!isInsideLagos(lat, lng)) {
          setStatus("outside");
          return;
        }
        // The box shows where you are, not a stop: the search starts from your own position and
        // walks you to a stop. The exact position is used only to find the street address and the
        // closest stop. What goes in the address of the results page is the rounded one.
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setFromText(t("home.currentLocation"));
        setNearby(closestStop(here, stops));
        setFrom({ lat, lng, place: null });
        setAccuracy(Math.round(pos.coords.accuracy));
        setStatus("found");
        void findAddress(here, mine);
      },
      () => setStatus("denied"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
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
      ? t("home.hint.found", { m: accuracy ?? "?" })
      : status !== "idle"
        ? t(HINTS[status])
        : typedButNotPicked
          ? t("home.hint.pick")
          : t(HINTS.idle);

  return (
    <AppShell>
      <form id="route-search" onSubmit={findRoutes}>
        <div className="rounded-b-sheet bg-primary px-6 pt-safe pb-[22px] text-white">
          <div className="flex items-center justify-between">
            <Logo variant="onPurple" height={30} />
            <ThemeToggle />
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
          {status === "found" && nearby !== null && (
            <p className="mt-1 text-[13px] font-semibold" role="status">
              {t("home.closestStop", {
                stop: nearby.name,
                distance: roughDistance(nearby.meters),
              })}
            </p>
          )}
        </div>
      </form>

      <div className="flex flex-col gap-4 px-6 py-5">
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
