"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { BottomNav } from "@/components/BottomNav";
import {
  DotIcon,
  MapIcon,
  PinIcon,
  PlusIcon,
  TargetIcon,
  WarningIcon,
} from "@/components/Icons";
import { MapPicker } from "@/components/MapPicker";
import { PlaceField } from "@/components/PlaceField";
import { useRecentPlaces } from "@/hooks/useRecentPlaces";
import { LAGOS_BOUNDS } from "@/lib/api";
import type { Point } from "@/lib/geo";
import { buildGoogleMapsDirectionsUrl } from "@/lib/google-maps-directions";
import type { PickerStop } from "@/lib/pin";
import type { PlaceMatch } from "@/lib/places";
import { rememberPlaces } from "@/lib/recent-places-store";
import { primaryButton } from "@/lib/ui";

type LocateStatus =
  | "idle"
  | "finding"
  | "found"
  | "denied"
  | "unsupported"
  | "outside";

// A place the person has picked, including how they chose it.
type Chosen = {
  lat: number;
  lng: number;
  place: PlaceMatch | null;
  source: "location" | "place" | "pin";
};

const HINTS: Record<LocateStatus, string> = {
  idle: "Tap the target icon to use your location",
  finding: "Finding where you dey...",
  found: "Location found. Not right? Tap the map icon to correct it.",
  denied:
    "We could not get your location. Type where you dey, or pick it on the map.",
  unsupported:
    "This phone cannot share its location. Type where you dey, or pick it on the map.",
  outside:
    "We only cover Lagos for now. Type where you dey, or pick it on the map.",
};

const roundButton =
  "flex h-11 w-11 flex-none items-center justify-center rounded-pill border-0 bg-primary-light text-primary";

function toChosen(place: PlaceMatch): Chosen {
  return { lat: place.lat, lng: place.lng, place, source: "place" };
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
  const recentPlaces = useRecentPlaces();
  const [fromText, setFromText] = useState("");
  const [from, setFrom] = useState<Chosen | null>(null);
  const [toText, setToText] = useState("");
  const [to, setTo] = useState<Chosen | null>(null);
  const [status, setStatus] = useState<LocateStatus>("idle");
  // Which box the map is open for, if any.
  const [picking, setPicking] = useState<"from" | "to" | null>(null);

  function locate() {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setStatus("finding");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = roundForPrivacy(pos.coords.latitude);
        const lng = roundForPrivacy(pos.coords.longitude);
        if (!isInsideLagos(lat, lng)) {
          setStatus("outside");
          return;
        }
        setFromText("My current location");
        setFrom({ lat, lng, place: null, source: "location" });
        setStatus("found");
      },
      () => setStatus("denied"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  // Typing again undoes the choice, so the box can never say one thing and mean another.
  function changeFrom(text: string) {
    setFromText(text);
    setFrom(null);
    setStatus("idle");
  }

  function pickFrom(place: PlaceMatch) {
    setFromText(place.name);
    setFrom(toChosen(place));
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

  // A spot chosen on the map. It is not a named stop, so it is never saved as a recent place.
  function confirmPin(point: Point) {
    if (picking === "from") {
      setFromText("Pinned on the map");
      setFrom({
        lat: point.lat,
        lng: point.lng,
        place: null,
        source: "pin",
      });
      setStatus("idle");
    } else if (picking === "to") {
      setToText("Pinned on the map");
      setTo({
        lat: point.lat,
        lng: point.lng,
        place: null,
        source: "pin",
      });
    }
    setPicking(null);
  }

  function findRoutes(e: FormEvent) {
    e.preventDefault();
    if (!from || !to) return;

    // Remember the named places that were searched, with the destination last so it is newest.
    // Your own location and pinned spots are never kept, only places from our list.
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
    status !== "idle"
      ? HINTS[status]
      : typedButNotPicked
        ? "Pick a place from the list to continue"
        : HINTS.idle;

  return (
    <AppShell>
      <form id="route-search" onSubmit={findRoutes}>
        <div className="rounded-b-sheet bg-primary px-6 pt-safe pb-[22px] text-white">
          <div className="text-lg font-extrabold">Danfo Padi</div>
          <h1 className="mt-4 mb-[18px] text-[28px] leading-[1.2] font-extrabold">
            Know which bus or keke to take
          </h1>

          <div className="rounded-card bg-white py-1 pr-2 pl-4 text-ink">
            <PlaceField
              label="Where you Dey"
              placeholder="Where you Dey"
              icon={<DotIcon className="flex-none" />}
              text={fromText}
              isChosen={from !== null}
              onTextChange={changeFrom}
              onPick={pickFrom}
              trailing={
                <>
                  <button
                    type="button"
                    className={roundButton}
                    aria-label="Pick where I am on the map"
                    onClick={() => setPicking("from")}
                  >
                    <MapIcon />
                  </button>
                  <button
                    type="button"
                    className={roundButton}
                    aria-label="Use my current location"
                    onClick={locate}
                  >
                    <TargetIcon />
                  </button>
                </>
              }
            />
            <div className="mr-2 h-px bg-line-mid" />
            <PlaceField
              label="Where you Dey go"
              placeholder="Where you Dey go"
              icon={<PinIcon className="flex-none" />}
              text={toText}
              isChosen={to !== null}
              onTextChange={changeTo}
              onPick={pickTo}
              trailing={
                <button
                  type="button"
                  className={roundButton}
                  aria-label="Pick where I am going on the map"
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

      <div className="flex flex-col gap-4 px-6 py-5">
        <button
          type="submit"
          form="route-search"
          className={primaryButton}
          disabled={!from || !to}
        >
          Find routes
        </button>

        {from?.source === "location" && to && (
          <a
            href={buildGoogleMapsDirectionsUrl(from, to)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-full items-center justify-center rounded-field border border-line-mid bg-white text-sm font-bold text-primary"
          >
            Get directions in Google Maps
          </a>
        )}

        <div className="flex gap-3">
          <Link
            href="/add-route"
            className="flex flex-1 flex-col gap-2.5 rounded-card bg-primary-light p-3.5 text-sm leading-snug font-bold"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-primary">
              <PlusIcon size={22} />
            </span>
            Add a route
          </Link>
          <Link
            href="/report-road"
            className="flex flex-1 flex-col gap-2.5 rounded-card bg-primary-light p-3.5 text-sm leading-snug font-bold"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-primary">
              <WarningIcon size={22} />
            </span>
            Report a road problem
          </Link>
        </div>

        {recentPlaces.length > 0 && (
          <>
            <h2 className="mt-1 text-sm font-bold text-muted">Recent places</h2>
            <ul className="flex flex-col gap-3.5">
              {recentPlaces.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-3.5 border-0 bg-transparent p-0 text-left text-base font-semibold"
                    onClick={() => pickTo(place)}
                  >
                    <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-primary-light text-primary">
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
            picking === "from"
              ? "Where are you starting from?"
              : "Where are you going?"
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
