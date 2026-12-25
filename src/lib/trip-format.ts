import type { Segment } from "./domain";
import type { NearbyStop } from "./geo";
import { english, type Translate } from "./messages";
import type { TripOption } from "./search";

// 1200 becomes "1,200".
export function withThousands(amount: number): string {
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// "₦600–900", or just "₦500" when the low and high are the same.
export function formatNaira(min: number, max: number): string {
  if (min === max) return `₦${withThousands(min)}`;
  return `₦${withThousands(min)}–${withThousands(max)}`;
}

// "51–95 min", or "5 min" when the low and high are the same.
export function formatMinutes(
  min: number,
  max: number,
  t: Translate = english,
): string {
  const unit = t("common.minutes");
  if (min === max) return `${min} ${unit}`;
  return `${min}–${max} ${unit}`;
}

// The small label on a leg: KEKE, BUS, WALK, BRT, TRAIN... Vehicle names are the same in every
// language riders use; only walking is translated. Riders say "train", not "rail".
export function modeTag(mode: Segment["mode"], t: Translate = english): string {
  if (mode === "walk") return t("tag.walk");
  return mode === "rail" ? "TRAIN" : mode.toUpperCase();
}

// " est." after a fare that is a range, in the chosen language.
export function estimateSuffix(
  legs: readonly Segment[],
  t: Translate = english,
): string {
  return isEstimate(legs) ? t("common.est") : "";
}

// A journey's fare is an estimate if any of its legs has a range, not a fixed price.
export function isEstimate(legs: readonly Segment[]): boolean {
  return legs.some((leg) => leg.fare_type === "range");
}

export function formatLegFare(leg: Segment, t: Translate = english): string {
  if (leg.mode === "walk") return t("fare.none");
  return formatNaira(leg.fare_min, leg.fare_max);
}

// How far to trust a fare, in words a rider understands.
export function confidenceLabel(
  confidence: Segment["confidence"],
  t: Translate = english,
): string {
  return t(`confidence.${confidence}`);
}

// The card title: "Via Mushin", "Direct" or "Walk". The name comes from our own stop data.
export function viaLabel(
  legs: readonly Segment[],
  stopName: (id: string) => string | undefined,
  t: Translate = english,
): string {
  const rides = legs.filter((leg) => leg.mode !== "walk");
  if (rides.length === 0) return t("via.walk");
  if (rides.length === 1) return t("via.direct");
  const name = stopName(rides[0].to_stop_id);
  return name ? t("via.stop", { stop: name }) : t("via.transfer");
}

// "First get to Ishaga bus stop", plus the walk if it is more than a step.
export function describeStart(
  access: NearbyStop,
  t: Translate = english,
): string {
  return access.walkMinutes > 0
    ? t("start.walk", { stop: access.stop.name, min: access.walkMinutes })
    : t("start.get", { stop: access.stop.name });
}

// A ride's line in the chosen language. Our descriptions are written in English as "A to B", so in
// another language the line is built from the two stop names instead. A note in brackets at the
// end, such as "(korope)", is kept.
export function describeRide(
  leg: Segment,
  t: Translate = english,
  stopName?: (id: string) => string | undefined,
): string {
  if (t === english || !stopName) return leg.description;
  const from = stopName(leg.from_stop_id);
  const to = stopName(leg.to_stop_id);
  if (!from || !to) return leg.description;
  const note = /\s(\([^()]{1,30}\))$/.exec(leg.description)?.[1];
  const line = t("row.ride", { from, to });
  return note ? `${line} ${note}` : line;
}

// One line of a route card.
export type TripRow = { key: string; tag: string; text: string; fare: string };

// The lines of a card: the walk to the first stop, each leg, and the walk from the last stop.
// Everything shown comes from our own data, never from the address.
export function buildTripRows(
  trip: Pick<TripOption, "journey" | "access" | "egress">,
  t: Translate = english,
  stopName?: (id: string) => string | undefined,
): TripRow[] {
  const rows: TripRow[] = [];

  if (trip.access.walkMinutes > 0) {
    rows.push({
      key: "walk-to-start",
      tag: t("tag.walk"),
      text: t("row.walkTo", {
        stop: trip.access.stop.name,
        min: trip.access.walkMinutes,
      }),
      fare: t("fare.none"),
    });
  }

  for (const leg of trip.journey.legs) {
    rows.push({
      key: leg.id,
      tag: modeTag(leg.mode, t),
      text: describeRide(leg, t, stopName),
      fare: formatLegFare(leg, t),
    });
  }

  if (trip.egress.walkMinutes > 0) {
    rows.push({
      key: "walk-from-end",
      tag: t("tag.walk"),
      text: t("row.walkFrom", {
        stop: trip.egress.stop.name,
        min: trip.egress.walkMinutes,
      }),
      fare: t("fare.none"),
    });
  }

  return rows;
}

// "Get off at National Orthopaedic Hospital", plus the walk if it is more than a step.
export function describeEnd(egress: NearbyStop, t: Translate = english): string {
  return egress.walkMinutes > 0
    ? t("end.getOffWalk", { stop: egress.stop.name, min: egress.walkMinutes })
    : t("end.getOff", { stop: egress.stop.name });
}
