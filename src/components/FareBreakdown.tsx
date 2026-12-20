import Link from "next/link";
import { reportableRides } from "@/lib/fare-report-client";
import type { LangCode } from "@/lib/i18n";
import { translator } from "@/lib/messages";
import type { TripOption } from "@/lib/search";
import { BOARDING_WAIT_MINUTES } from "@/lib/summary";
import {
  buildTripRows,
  confidenceLabel,
  describeEnd,
  describeStart,
  estimateSuffix,
  formatMinutes,
  formatNaira,
  isEstimate,
} from "@/lib/trip-format";
import type { TripMapData } from "@/lib/trip-map";
import { primaryButton } from "@/lib/ui";
import { FareReportForm } from "./FareReportForm";
import { CheckCircleIcon } from "./Icons";
import { RouteMap } from "./RouteMap";
import { SaveTripButton } from "./SavedTripsButton";

const secondaryButton =
  "flex min-h-11 w-full items-center justify-center rounded-field border border-line-mid bg-surface text-sm font-bold text-accent disabled:cursor-not-allowed disabled:opacity-50";

type FareBreakdownProps = {
  trip: TripOption;
  // What we keep if the person saves this trip: where to open it again, and two lines for the list.
  save: { href: string; title: string; via: string };
  // The line and dots for the map.
  map: TripMapData;
  // Where "Start navigation" goes.
  navigateHref: string;
  // The visitor's language, and stop names so each ride can be said in it.
  lang?: LangCode;
  stopName?: (id: string) => string | undefined;
};

// Every part of one trip, with what each part costs and the total.
export function FareBreakdown({
  trip,
  save,
  map,
  navigateHref,
  lang = "en",
  stopName,
}: FareBreakdownProps) {
  const t = translator(lang);
  const { summary } = trip;
  const rows = buildTripRows(trip, t, stopName);
  const verified =
    summary.confidence === "medium" || summary.confidence === "high";

  return (
    <div className="flex flex-col gap-4 px-6 pb-safe">
      <section className="rounded-card bg-primary-light p-4">
        <p className="text-xs font-bold text-primary-deep">
          {t("trip.start")}
        </p>
        <p className="mt-1 text-[15px] font-semibold">
          {describeStart(trip.access, t)}
        </p>
      </section>

      <section aria-labelledby="fare-parts">
        <h2 id="fare-parts" className="sr-only">
          {t("trip.parts")}
        </h2>
        <ul>
          {rows.map((row) => (
            <li
              key={row.key}
              className="flex items-start justify-between gap-3 border-b border-line-soft py-3"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-md bg-primary px-2 py-0.5 text-[11px] font-extrabold text-white">
                  {row.tag}
                </span>
                <p className="text-[15px] leading-snug font-semibold">
                  {row.text}
                </p>
              </div>
              <p className="flex-none text-[15px] font-bold">
                {row.tag === t("tag.walk") ? t("fare.free") : row.fare}
              </p>
            </li>
          ))}
        </ul>

        <div className="flex items-baseline justify-between pt-4">
          <span className="text-base font-extrabold">{t("trip.total")}</span>
          <span className="text-2xl font-extrabold text-accent">
            {formatNaira(summary.fareMin, summary.fareMax)}
            {estimateSuffix(trip.journey.legs, t)}
          </span>
        </div>
        <p className="mt-1 text-[13px] text-muted">
          {t("trip.travelTime", {
            time: formatMinutes(summary.timeMin, summary.timeMax, t),
            low: BOARDING_WAIT_MINUTES.min,
            high: BOARDING_WAIT_MINUTES.max,
          })}
        </p>
      </section>

      <section className="rounded-card bg-primary-light p-4">
        <p
          className={`flex items-center gap-1.5 text-sm font-bold ${verified ? "text-accent" : "text-primary-deep"}`}
        >
          {verified && <CheckCircleIcon size={18} />}
          {confidenceLabel(summary.confidence, t)}
        </p>
        <p className="mt-1 text-[13px] leading-normal text-muted">
          {t("trip.negotiated")}
        </p>
      </section>

      <section className="rounded-card border border-line-mid p-4">
        <p className="text-xs font-bold text-primary-deep">{t("trip.end")}</p>
        <p className="mt-1 text-[15px] font-semibold">
          {describeEnd(trip.egress, t)}
        </p>
      </section>

      <RouteMap data={map} lang={lang} />
      <div className="flex flex-col gap-3">
        <Link href={navigateHref} prefetch={false} className={primaryButton}>
          {t("trip.startNavigation")}
        </Link>

        <FareReportForm
          rides={reportableRides(trip.journey.legs, t, stopName)}
          buttonClassName={secondaryButton}
          lang={lang}
        />
        <SaveTripButton
          lang={lang}
          trip={{
            href: save.href,
            title: save.title,
            via: save.via,
            fareMin: summary.fareMin,
            fareMax: summary.fareMax,
            estimate: isEstimate(trip.journey.legs),
          }}
        />
      </div>
    </div>
  );
}
