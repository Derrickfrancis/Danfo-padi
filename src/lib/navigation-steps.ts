import type { Segment, Stop } from "./domain";
import { distanceMeters, type Point } from "./geo";
import type { TripOption } from "./search";
import { BOARDING_WAIT_MINUTES } from "./summary";
import { english, type MessageKey, type Translate } from "./messages";
import { estimateSuffix, formatMinutes, formatNaira } from "./trip-format";

// One screen of the step-by-step guide.
export type NavigationStep = {
  kind: "walk" | "ride" | "arrive";
  tag: string; // the small label, for example "KEKE"
  title: string; // what to do, for example "Keke to Mushin"
  detail: string; // a sentence or two of help
  facts: string[]; // short facts: time, fare, waiting
  // The place this step ends at, so the phone can tell when you have got there. The arrived step has none.
  target: { name: string; lat: number; lng: number } | null;
};

const MODE_KEYS: Record<Segment["mode"], MessageKey> = {
  walk: "mode.walk",
  keke: "mode.keke",
  bus: "mode.bus",
  brt: "mode.brt",
  rail: "mode.rail",
  ferry: "mode.ferry",
};

const SAME_TARGET_METERS = 8;

function sameDirection(a: NavigationStep, b: NavigationStep): boolean {
  const sameTarget =
    a.target === null || b.target === null
      ? a.target === b.target
      : distanceMeters(a.target, b.target) <= SAME_TARGET_METERS;
  return (
    sameTarget &&
    a.kind === b.kind &&
    a.title.trim().toLowerCase() === b.title.trim().toLowerCase() &&
    a.detail.trim().toLowerCase() === b.detail.trim().toLowerCase()
  );
}

// Makes sure a sentence ends with a full stop, without doubling one that is already there.
function sentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

// Turns one trip into the steps a person follows: walk to the first stop, each ride or walk in
// turn, the walk to the destination, and a last "you have arrived" screen.
export function buildNavigationSteps(
  trip: Pick<TripOption, "journey" | "access" | "egress" | "summary">,
  stopById: (id: string) => Stop | undefined,
  destination: Point,
  t: Translate = english,
): NavigationStep[] {
  const nameOf = (id: string) => stopById(id)?.name ?? t("step.nextStop");
  const minutes = (min: number, max: number) => formatMinutes(min, max, t);
  // Where a step ends, if we know the stop.
  const targetOf = (id: string) => {
    const stop = stopById(id);
    return stop ? { name: stop.name, lat: stop.lat, lng: stop.lng } : null;
  };
  const steps: NavigationStep[] = [];
  function addStep(step: NavigationStep): void {
    if (!steps.some((existing) => sameDirection(existing, step))) {
      steps.push(step);
    }
  }

  if (trip.access.walkMinutes > 0) {
    addStep({
      kind: "walk",
      tag: t("tag.walk"),
      title: t("step.walkTo", { stop: trip.access.stop.name }),
      detail: t("step.walkFromHere", { m: trip.access.meters }),
      facts: [
        t("step.about", {
          time: minutes(trip.access.walkMinutes, trip.access.walkMinutes),
        }),
      ],
      target: targetOf(trip.access.stop.id),
    });
  }

  for (const leg of trip.journey.legs) {
    const from = nameOf(leg.from_stop_id);
    const to = nameOf(leg.to_stop_id);

    if (leg.mode === "walk") {
      addStep({
        kind: "walk",
        tag: t("tag.walk"),
        title: t("step.walkTo", { stop: to }),
        detail: leg.description,
        facts: [minutes(leg.time_min, leg.time_max)],
        target: targetOf(leg.to_stop_id),
      });
      continue;
    }

    // Only repeat the description when it says something more than "A to B".
    const restates =
      leg.description.trim().toLowerCase() === `${from} to ${to}`.toLowerCase();
    const name = t(MODE_KEYS[leg.mode]);
    const board = t("step.board", { stop: from });
    addStep({
      kind: "ride",
      tag: leg.mode.toUpperCase(),
      title: t("step.ride", { mode: name, stop: to }),
      detail: restates ? board : `${board} ${sentence(leg.description)}`,
      facts: [
        t("step.onBoard", { time: minutes(leg.time_min, leg.time_max) }),
        `${formatNaira(leg.fare_min, leg.fare_max)}${estimateSuffix([leg], t)}`,
        t("step.waiting", {
          low: BOARDING_WAIT_MINUTES.min,
          high: BOARDING_WAIT_MINUTES.max,
        }),
      ],
      target: targetOf(leg.to_stop_id),
    });
  }

  if (trip.egress.walkMinutes > 0) {
    addStep({
      kind: "walk",
      tag: t("tag.walk"),
      title: t("step.walkToDestination"),
      detail: t("step.fromStop", {
        stop: trip.egress.stop.name,
        m: trip.egress.meters,
      }),
      facts: [
        t("step.about", {
          time: minutes(trip.egress.walkMinutes, trip.egress.walkMinutes),
        }),
      ],
      target: {
        name: t("step.yourDestination"),
        lat: destination.lat,
        lng: destination.lng,
      },
    });
  }

  addStep({
    kind: "arrive",
    tag: t("tag.done"),
    title: t("step.arrived"),
    detail: t("step.arrivedDetail"),
    facts: [
      t("step.totalFare", {
        fare: `${formatNaira(trip.summary.fareMin, trip.summary.fareMax)}${estimateSuffix(trip.journey.legs, t)}`,
      }),
      t("step.tripTime", {
        time: minutes(trip.summary.timeMin, trip.summary.timeMax),
      }),
    ],
    target: null,
  });

  return steps;
}

// Moving through the steps. They never go past the first or the last one.
export function nextStepIndex(index: number, count: number): number {
  const safe = Number.isFinite(index) ? Math.max(Math.floor(index), 0) : 0;
  return Math.min(safe + 1, Math.max(count - 1, 0));
}

export function previousStepIndex(index: number): number {
  const safe = Number.isFinite(index) ? Math.floor(index) : 0;
  return Math.max(safe - 1, 0);
}
