import Link from "next/link";
import type { ReactNode } from "react";
import { english, type MessageKey, type Translate } from "@/lib/messages";
import { reasonText } from "@/lib/ranking";
import type { TripOption } from "@/lib/search";
import {
  buildTripRows,
  confidenceLabel,
  estimateSuffix,
  formatMinutes,
  formatNaira,
} from "@/lib/trip-format";
import { CheckCircleIcon } from "./Icons";

const BADGE_LABELS: Record<"cheapest" | "fastest", MessageKey> = {
  cheapest: "card.cheapest",
  fastest: "card.fastest",
};

type TripCardProps = {
  trip: TripOption;
  title: string; // for example "Via Mushin"
  highlighted: boolean; // outlined, like the top card on the Cheapest and Fastest tabs
  detailHref: string; // where "Fare breakdown" goes
  startHref: string; // where "Start" goes
  t?: Translate; // the phrasebook for the visitor's language
  stopName?: (id: string) => string | undefined; // to say each ride in that language
};

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-pill bg-primary px-2.5 py-1 text-[11px] font-extrabold text-white">
      {children}
    </span>
  );
}

// One way of making the trip, with its fare, time, and every leg.
export function TripCard({
  trip,
  title,
  highlighted,
  detailHref,
  startHref,
  t = english,
  stopName,
}: TripCardProps) {
  const { summary } = trip;
  const rows = buildTripRows(trip, t, stopName);
  const verified =
    summary.confidence === "medium" || summary.confidence === "high";

  return (
    <article
      className={`rounded-card bg-surface p-4 ${highlighted ? "border-2 border-accent" : "border border-line-mid"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-primary-deep">{title}</h2>
        <div className="flex flex-wrap justify-end gap-1.5">
          {trip.isBest && <Badge>{t("card.bestMatch")}</Badge>}
          {trip.badges.map((badge) => (
            <Badge key={badge}>{t(BADGE_LABELS[badge])}</Badge>
          ))}
        </div>
      </div>

      <p className="mt-2 text-[28px] leading-none font-extrabold text-accent">
        {formatNaira(summary.fareMin, summary.fareMax)}
        {estimateSuffix(trip.journey.legs, t)}
      </p>
      <p className="mt-1.5 text-sm font-bold">
        {formatMinutes(summary.timeMin, summary.timeMax, t)}
      </p>
      <p className="mt-1 text-[13px] text-muted">
        {reasonText(trip.reasonCode, t)}
      </p>

      <p
        className={`mt-2 flex items-center gap-1.5 text-[13px] font-semibold ${verified ? "text-accent" : "text-muted"}`}
      >
        {verified && <CheckCircleIcon size={16} />}
        {confidenceLabel(summary.confidence, t)}
      </p>

      <ul className="mt-3 flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.key} className="flex items-start gap-3">
            <span className="mt-0.5 rounded-md bg-primary px-2 py-0.5 text-[11px] font-extrabold text-white">
              {row.tag}
            </span>
            <div>
              <p className="text-[15px] leading-snug font-semibold">
                {row.text}
              </p>
              <p className="text-[13px] text-muted">{row.fare}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex gap-3">
        <Link
          href={detailHref}
          prefetch={false}
          className="flex min-h-11 flex-1 items-center justify-center rounded-field bg-primary-light text-sm font-bold text-accent"
        >
          {t("card.breakdown")}
        </Link>
        <Link
          href={startHref}
          prefetch={false}
          className="flex min-h-11 flex-1 items-center justify-center rounded-field bg-primary text-sm font-bold text-white"
        >
          {t("card.start")}
        </Link>
      </div>
    </article>
  );
}
