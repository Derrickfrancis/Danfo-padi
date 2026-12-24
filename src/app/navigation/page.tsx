import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ChevronLeftIcon } from "@/components/Icons";
import { Message } from "@/components/Message";
import { NavigationGuide } from "@/components/NavigationGuide";

import { getNetwork, getSegmentShapes } from "@/lib/data";
import { reportableRides } from "@/lib/fare-report-client";
import { buildNavigationSteps } from "@/lib/navigation-steps";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { buildRoutesHref, type RawParams } from "@/lib/routes-query";
import { searchTrips } from "@/lib/search";
import { viaLabel } from "@/lib/trip-format";
import { buildTripMap } from "@/lib/trip-map";
import { stopsNearTrip } from "@/lib/trip-trace";
import { buildTripHref, parseTripQuery } from "@/lib/trip-query";
import { getRequestTranslator } from "@/lib/server-language";
import { iconButton } from "@/lib/ui";

// Every visit to this page runs a search, so it has its own limit too.
const navigateLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

type NavigatePageProps = { searchParams: Promise<RawParams> };

// What shows for a moment while the search runs. It must not read anything per visitor.
function NavigateLoading() {
  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link href="/home" className={iconButton} aria-label="Back to home">
          <ChevronLeftIcon />
        </Link>
        <div className="h-10 w-48 rounded-chip bg-primary-light motion-safe:animate-pulse" />
        <ThemeToggle variant="plain" className="ml-auto" />
      </header>
      <div className="flex flex-col gap-4 px-6" role="status">
        {[0, 1].map((block) => (
          <div
            key={block}
            className="h-36 rounded-card bg-primary-light motion-safe:animate-pulse"
          />
        ))}
        <span className="sr-only">Loading your trip...</span>
      </div>
    </AppShell>
  );
}

// The page itself reads nothing per visitor. It hands the address to the part inside
// the placeholder, so the loading screen can be sent to the phone immediately.
export default function NavigatePage({ searchParams }: NavigatePageProps) {
  return (
    <Suspense fallback={<NavigateLoading />}>
      <NavigateContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NavigateContent({ searchParams }: NavigatePageProps) {
  // Says: everything below is decided fresh for each visitor, at the moment they arrive.
  await connection();
  const { lang, t } = await getRequestTranslator();

  // First gate: has this client asked too often?
  const rate = navigateLimiter.check(getClientKey(await headers()));
  if (!rate.allowed) {
    return (
      <Message
        title={t("msg.tooMany.title")}
        text={t("msg.tooMany.text")}
        lang={lang}
      />
    );
  }

  // Second gate: is the address exactly what we expect? We say nothing about why not.
  // This page takes the same address as the fare breakdown.
  const parsed = parseTripQuery(await searchParams);
  if (!parsed.ok) {
    return (
      <Message
        title={t("msg.badLink.title")}
        text={t("msg.badLink.text")}
        lang={lang}
      />
    );
  }

  // We never trust the trip id. We run the search again and look for it in the results.
  const { origin, destination, tripId } = parsed.data;
  const network = await getNetwork();
  const trip = searchTrips(network, origin, destination).find(
    (option) => option.journey.id === tripId,
  );

  if (!trip) {
    return (
      <Message
        title={t("msg.gone.title")}
        text={t("msg.gone.text")}
        href={buildRoutesHref(origin, destination, "best")}
        actionLabel={t("msg.backToRoutes")}
        lang={lang}
      />
    );
  }

  const stopById = new Map(network.stops.map((stop) => [stop.id, stop]));
  const stopName = (id: string) => stopById.get(id)?.name;
  const steps = buildNavigationSteps(
    trip,
    (id) => stopById.get(id),
    destination,
    t,
  );
  const shapes = await getSegmentShapes();
  const mapData = buildTripMap(
    trip,
    (id) => stopById.get(id),
    origin,
    destination,
    { shapeOf: (id) => shapes.get(id), t },
  );
  const via = viaLabel(trip.journey.legs, stopName, t);
  // For trip sharing: the stops the directions go through, and our stops near them, so the phone can
  // note which ones the rider really passes. Only ids and positions of bus stops, nothing about them.
  const plannedStops: string[] = [];
  for (const leg of trip.journey.legs)
    for (const id of [leg.from_stop_id, leg.to_stop_id])
      if (stopById.has(id) && plannedStops[plannedStops.length - 1] !== id)
        plannedStops.push(id);
  const onTrip = plannedStops.flatMap((id) => {
    const stop = stopById.get(id);
    return stop ? [stop] : [];
  });
  const tripStops = stopsNearTrip(network.stops, onTrip).map((stop) => ({
    id: stop.id,
    lat: stop.lat,
    lng: stop.lng,
  }));

  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link
          href={buildTripHref(origin, destination, tripId)}
          className={iconButton}
          aria-label={t("navigation.backToBreakdown")}
        >
          <ChevronLeftIcon />
        </Link>
        <div className="min-w-0">
          <h1 className="text-lg leading-tight font-extrabold">
            {t("navigation.title")}
          </h1>
          <p className="text-[13px] text-muted">{via}</p>
        </div>
        <ThemeToggle variant="plain" className="ml-auto" lang={lang} />
      </header>
      <NavigationGuide
        steps={steps}
        mapData={mapData}
        rides={reportableRides(trip.journey.legs, t, stopName)}
        lang={lang}
        plannedStops={plannedStops}
        tripStops={tripStops}
      />
    </AppShell>
  );
}
