import { headers } from "next/headers";
import { describeNoRoutes } from "@/lib/coverage";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ChevronLeftIcon } from "@/components/Icons";
import { Message } from "@/components/Message";
import { RouteTabs } from "@/components/RouteTabs";
import { TripCard } from "@/components/TripCard";
import { getNetwork } from "@/lib/data";
import { sortJourneys } from "@/lib/ranking";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { parseRoutesQuery, type RawParams } from "@/lib/routes-query";
import { searchTrips } from "@/lib/search";
import { describeStart, viaLabel } from "@/lib/trip-format";
import { buildNavigateHref, buildTripHref } from "@/lib/trip-query";
import { getRequestTranslator } from "@/lib/server-language";
import { iconButton } from "@/lib/ui";

// Every visit to this page runs a search, so it has its own limit too.
const pageLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

type RoutesPageProps = { searchParams: Promise<RawParams> };

// What shows for a moment while the search runs. It is the same shape as the real
// screen, so nothing jumps when the cards arrive. It must not read anything per visitor.
function RoutesLoading() {
  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link href="/home" className={iconButton} aria-label="Back to home">
          <ChevronLeftIcon />
        </Link>
        <div className="h-10 w-48 rounded-chip bg-primary-light motion-safe:animate-pulse" />
        <ThemeToggle variant="plain" className="ml-auto" />
      </header>
      <div className="flex gap-2 px-6">
        {[0, 1, 2].map((tab) => (
          <div
            key={tab}
            className="h-11 w-24 rounded-pill bg-primary-light motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="flex flex-col gap-4 px-6 pt-4" role="status">
        {[0, 1].map((card) => (
          <div
            key={card}
            className="h-72 rounded-card bg-primary-light motion-safe:animate-pulse"
          />
        ))}
        <span className="sr-only">Finding routes...</span>
      </div>
    </AppShell>
  );
}

// The page itself reads nothing per visitor. It hands the address to the part inside
// the placeholder, so the loading screen can be sent to the phone immediately.
export default function RoutesPage({ searchParams }: RoutesPageProps) {
  return (
    <Suspense fallback={<RoutesLoading />}>
      <RoutesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RoutesContent({ searchParams }: RoutesPageProps) {
  // Says: everything below is decided fresh for each visitor, at the moment they arrive.
  // The rate limiter reads the clock, and Next.js only allows that after this line.
  await connection();
  const { lang, t } = await getRequestTranslator();

  // First gate: has this client searched too often?
  const rate = pageLimiter.check(getClientKey(await headers()));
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
  const parsed = parseRoutesQuery(await searchParams);
  if (!parsed.ok) {
    return (
      <Message
        title={t("msg.badLink.title")}
        text={t("msg.badLink.text")}
        lang={lang}
      />
    );
  }

  const { origin, destination, sort } = parsed.data;
  const network = await getNetwork();
  const ranked = searchTrips(network, origin, destination);

  if (ranked.length === 0) {
    return (
      <Message
        title={t("msg.noRoutes.title")}
        text={describeNoRoutes(
          network.stops,
          origin,
          destination,
          undefined,
          t,
        )}
        lang={lang}
        secondary={{ href: "/suggest", label: t("suggest.link") }}
      />
    );
  }

  const trips = sortJourneys(ranked, sort);
  const first = ranked[0];
  const stopNames = new Map(network.stops.map((stop) => [stop.id, stop.name]));
  const stopName = (id: string) => stopNames.get(id);

  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link
          href="/home"
          className={iconButton}
          aria-label={t("common.backHome")}
        >
          <ChevronLeftIcon />
        </Link>
        <div className="min-w-0">
          <h1 className="text-lg leading-tight font-extrabold">
            {t("routes.title", {
              area: first.access.stop.area,
              stop: first.egress.stop.name,
            })}
          </h1>
          <p className="text-[13px] text-muted">
            {describeStart(first.access, t)}
          </p>
        </div>
        <ThemeToggle variant="plain" className="ml-auto" lang={lang} />
      </header>

      <RouteTabs
        active={sort}
        origin={origin}
        destination={destination}
        t={t}
      />

      {sort === "fastest" && (
        <p className="mx-6 mt-3 rounded-chip bg-primary-light px-3.5 py-2.5 text-[13px] font-semibold text-primary-deep">
          {t("routes.traffic")}
        </p>
      )}

      <div className="flex flex-col gap-4 px-6 pt-4 pb-safe">
        {trips.map((trip, index) => (
          <TripCard
            key={trip.journey.id}
            trip={trip}
            title={viaLabel(trip.journey.legs, stopName, t)}
            highlighted={sort !== "best" && index === 0}
            detailHref={buildTripHref(origin, destination, trip.journey.id)}
            startHref={buildNavigateHref(origin, destination, trip.journey.id)}
            t={t}
            stopName={stopName}
          />
        ))}
      </div>
    </AppShell>
  );
}
