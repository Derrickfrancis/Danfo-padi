import type { Segment, Stop } from "./domain";
import { distanceMeters, type Point } from "./geo";
import type { TripOption } from "./search";
import { BOARDING_WAIT_MINUTES } from "./summary";
import { formatMinutes, formatNaira, isEstimate } from "./trip-format";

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

const MODE_NAMES: Record<Segment["mode"], string> = {
  walk: "Walk",
  keke: "Keke",
  bus: "Bus",
  brt: "BRT",
  rail: "Train",
  ferry: "Ferry",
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
): NavigationStep[] {
  const nameOf = (id: string) => stopById(id)?.name ?? "the next stop";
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
      tag: "WALK",
      title: `Walk to ${trip.access.stop.name}`,
      detail: `It is about ${trip.access.meters} m from where you are.`,
      facts: [`About ${trip.access.walkMinutes} min`],
      target: targetOf(trip.access.stop.id),
    });
  }

  for (const leg of trip.journey.legs) {
    const from = nameOf(leg.from_stop_id);
    const to = nameOf(leg.to_stop_id);

    if (leg.mode === "walk") {
      addStep({
        kind: "walk",
        tag: "WALK",
        title: `Walk to ${to}`,
        detail: leg.description,
        facts: [formatMinutes(leg.time_min, leg.time_max)],
        target: targetOf(leg.to_stop_id),
      });
      continue;
    }

    // Only repeat the description when it says something more than "A to B".
    const restates =
      leg.description.trim().toLowerCase() === `${from} to ${to}`.toLowerCase();
    const name = MODE_NAMES[leg.mode];
    addStep({
      kind: "ride",
      tag: name.toUpperCase(),
      title: `${name} to ${to}`,
      detail: restates
        ? `Board at ${from}.`
        : `Board at ${from}. ${sentence(leg.description)}`,
      facts: [
        `${formatMinutes(leg.time_min, leg.time_max)} on board`,
        `${formatNaira(leg.fare_min, leg.fare_max)}${isEstimate([leg]) ? " est." : ""}`,
        `Waiting: about ${BOARDING_WAIT_MINUTES.min}\u2013${BOARDING_WAIT_MINUTES.max} min`,
      ],
      target: targetOf(leg.to_stop_id),
    });
  }

  if (trip.egress.walkMinutes > 0) {
    addStep({
      kind: "walk",
      tag: "WALK",
      title: "Walk to your destination",
      detail: `From ${trip.egress.stop.name}, it is about ${trip.egress.meters} m.`,
      facts: [`About ${trip.egress.walkMinutes} min`],
      target: {
        name: "your destination",
        lat: destination.lat,
        lng: destination.lng,
      },
    });
  }

  addStep({
    kind: "arrive",
    tag: "DONE",
    title: "You have arrived",
    detail:
      "Fares and times can change, so what you pay may differ from this estimate.",
    facts: [
      `Total fare ${formatNaira(trip.summary.fareMin, trip.summary.fareMax)}${isEstimate(trip.journey.legs) ? " est." : ""}`,
      `Trip time ${formatMinutes(trip.summary.timeMin, trip.summary.timeMax)}`,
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
