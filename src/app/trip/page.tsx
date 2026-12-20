import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FareBreakdown } from "@/components/FareBreakdown";
import { ChevronLeftIcon } from "@/components/Icons";
import { Message } from "@/components/Message";
import { getNetwork, getSegmentShapes } from "@/lib/data";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { buildRoutesHref, type RawParams } from "@/lib/routes-query";
import { searchTrips } from "@/lib/search";
import { buildTripMap } from "@/lib/trip-map";
import { viaLabel } from "@/lib/trip-format";
import {
  buildNavigateHref,
  buildTripHref,
  parseTripQuery,
} from "@/lib/trip-query";
import { getRequestTranslator } from "@/lib/server-language";
import { iconButton } from "@/lib/ui";

// Every visit to this page runs a search, so it has its own limit too.
const tripLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

type TripPageProps = { searchParams: Promise<RawParams> };

// What shows for a moment while the search runs. It must not read anything per visitor.
function TripLoading() {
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
        {[0, 1, 2].map((block) => (
          <div
            key={block}
            className="h-28 rounded-card bg-primary-light motion-safe:animate-pulse"
          />
        ))}
        <span className="sr-only">Loading the fare breakdown...</span>
      </div>
    </AppShell>
  );
}

// The page itself reads nothing per visitor. It hands the address to the part inside
// the placeholder, so the loading screen can be sent to the phone immediately.
export default function TripPage({ searchParams }: TripPageProps) {
  return (
    <Suspense fallback={<TripLoading />}>
      <TripContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TripContent({ searchParams }: TripPageProps) {
  // Says: everything below is decided fresh for each visitor, at the moment they arrive.
  await connection();
  const { lang, t } = await getRequestTranslator();

  // First gate: has this client asked too often?
  const rate = tripLimiter.check(getClientKey(await headers()));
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
  const routesHref = buildRoutesHref(origin, destination, "best");

  if (!trip) {
    return (
      <Message
        title={t("msg.gone.title")}
        text={t("msg.gone.text")}
        href={routesHref}
        actionLabel={t("msg.backToRoutes")}
        lang={lang}
      />
    );
  }

  const stopById = new Map(network.stops.map((stop) => [stop.id, stop]));
  const stopName = (id: string) => stopById.get(id)?.name;
  const via = viaLabel(trip.journey.legs, stopName, t);
  const shapes = await getSegmentShapes();
  const map = buildTripMap(trip, (id) => stopById.get(id), origin, destination, {
    shapeOf: (id) => shapes.get(id),
    t,
  });
  const navigateHref = buildNavigateHref(origin, destination, tripId);
  const save = {
    href: buildTripHref(origin, destination, tripId),
    // Kept short enough that the saved list will always accept it.
    title: t("routes.title", {
      area: trip.access.stop.area,
      stop: trip.egress.stop.name,
    }).slice(0, 200),
    via: via.slice(0, 200),
  };

  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link
          href={routesHref}
          className={iconButton}
          aria-label={t("msg.backToRoutes")}
        >
          <ChevronLeftIcon />
        </Link>
        <div className="min-w-0">
          <h1 className="text-lg leading-tight font-extrabold">
            {t("trip.title")}
          </h1>
          <p className="text-[13px] text-muted">{via}</p>
        </div>
        <ThemeToggle variant="plain" className="ml-auto" lang={lang} />
      </header>
      <FareBreakdown
        trip={trip}
        save={save}
        map={map}
        navigateHref={navigateHref}
        lang={lang}
        stopName={stopName}
      />
    </AppShell>
  );
}
