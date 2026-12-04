"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocationTracking } from "@/hooks/useLocationTracking";
import { describeDistance, hasReached, metersTo } from "@/lib/location-tracker";
import {
  nextStepIndex,
  previousStepIndex,
  type NavigationStep,
} from "@/lib/navigation-steps";
import type { TripMapData } from "@/lib/trip-map";
import { primaryButton } from "@/lib/ui";
import { RouteMap } from "./RouteMap";

const secondaryButton =
  "flex min-h-[52px] flex-1 items-center justify-center rounded-field border border-line-mid bg-white text-base font-bold text-primary disabled:cursor-not-allowed disabled:opacity-50";

const smallButton =
  "mt-3 flex min-h-11 w-full items-center justify-center rounded-field bg-primary-light text-sm font-bold text-primary";

type NavigationGuideProps = {
  steps: NavigationStep[]; // always ends with the "you have arrived" step
  mapData: TripMapData; // the line and dots for the map
};

// Shows one step of the trip at a time, with big text, Back and Next buttons, and the map below.
// If the person chooses, it also follows their position, says how far the next stop is, and shows
// them on the map with a dashed line to that stop.
export function NavigationGuide({ steps, mapData }: NavigationGuideProps) {
  const [index, setIndex] = useState(0);
  const location = useLocationTracking();

  const last = steps.length - 1;
  const step = steps[index] ?? steps[last];
  const arrived = index >= last;
  // The "arrived" screen is not counted as a step to do.
  const stepsToDo = Math.max(last, 1);

  const fix = location.fix;
  const target = step.target;
  const reached = fix !== null && target !== null && hasReached(fix, target);

  function goNext() {
    const next = nextStepIndex(index, steps.length);
    setIndex(next);
    // There is nothing left to follow once you have arrived.
    if (next >= last) location.stop();
  }

  return (
    <div className="flex flex-col gap-4 px-6 pb-safe">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-muted">
          {arrived ? "Finished" : `Step ${index + 1} of ${stepsToDo}`}
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Trip progress"
        aria-valuemin={0}
        aria-valuemax={stepsToDo}
        aria-valuenow={Math.min(index, stepsToDo)}
        className="flex gap-1.5"
      >
        {steps.map((item, position) => (
          <span
            key={`${position}-${item.title}`}
            className={`h-1.5 flex-1 rounded-pill ${position <= index ? "bg-primary" : "bg-line-mid"}`}
          />
        ))}
      </div>

      {/* A polite announcement for screen readers whenever the step changes. */}
      <section
        aria-live="polite"
        className="rounded-card border-2 border-primary p-5"
      >
        <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-extrabold text-white">
          {step.tag}
        </span>
        <h2 className="mt-3 text-2xl leading-tight font-extrabold">
          {step.title}
        </h2>
        <p className="mt-2 text-[15px] leading-normal text-muted">
          {step.detail}
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {step.facts.map((fact) => (
            <li
              key={fact}
              className="rounded-pill bg-primary-light px-3 py-1.5 text-[13px] font-bold text-primary-deep"
            >
              {fact}
            </li>
          ))}
        </ul>
      </section>

      {/* Only suggests the next step. GPS can be wrong by tens of metres, so the person decides. */}
      {location.status === "tracking" && reached && !arrived && target && (
        <div role="status" className="rounded-card bg-primary-light p-4">
          <p className="text-sm font-bold text-primary-deep">
            You look to be at {target.name}.
          </p>
          <button type="button" onClick={goNext} className={smallButton}>
            Yes, go to the next step
          </button>
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((current) => previousStepIndex(current))}
          className={secondaryButton}
        >
          Back
        </button>
        {arrived ? (
          <Link href="/home" className={`${primaryButton} flex-1`}>
            Back to home
          </Link>
        ) : (
          <button
            type="button"
            onClick={goNext}
            className={`${primaryButton} flex-1`}
          >
            Next step
          </button>
        )}
      </div>

      {arrived && (
        <button
          type="button"
          disabled
          title="Coming soon"
          className={`${secondaryButton} flex-none`}
        >
          Report a wrong fare
        </button>
      )}

      {!arrived && (
        <section
          aria-labelledby="follow-heading"
          className="rounded-card border border-line-mid p-4"
        >
          <h2
            id="follow-heading"
            className="text-xs font-bold text-primary-deep"
          >
            YOUR LOCATION
          </h2>

          {location.status === "off" && (
            <>
              <p className="mt-1 text-[13px] leading-normal text-muted">
                Follow your location to see how far the next stop is, and to see
                yourself on the map. It stays on this phone and is never sent to
                us. Keep this screen open, because a web page cannot follow you
                in the background.
              </p>
              <button
                type="button"
                onClick={location.start}
                className={smallButton}
              >
                Follow my location
              </button>
            </>
          )}

          {location.status === "searching" && (
            <>
              <p role="status" className="mt-1 text-[13px] text-muted">
                Finding where you are...
              </p>
              <button
                type="button"
                onClick={location.stop}
                className={smallButton}
              >
                Stop following
              </button>
            </>
          )}

          {location.status === "tracking" && fix && (
            <>
              <p role="status" className="mt-1 text-[15px] font-semibold">
                {target
                  ? describeDistance(
                      metersTo(fix, target),
                      target.name,
                      reached,
                    )
                  : "Following your location"}
              </p>
              <p className="mt-1 text-[13px] text-muted">{`Accuracy about ${Math.round(fix.accuracy)} m. It can be off between tall buildings.`}</p>
              <button
                type="button"
                onClick={location.stop}
                className={smallButton}
              >
                Stop following
              </button>
            </>
          )}

          {location.status === "denied" && (
            <>
              <p
                role="alert"
                className="mt-1 text-[13px] leading-normal text-muted"
              >
                Location is blocked for this site. Allow it in your browser
                settings, then try again.
              </p>
              <button
                type="button"
                onClick={location.start}
                className={smallButton}
              >
                Try again
              </button>
            </>
          )}

          {location.status === "unavailable" && (
            <>
              <p
                role="alert"
                className="mt-1 text-[13px] leading-normal text-muted"
              >
                We could not get your location. Check that location is switched
                on and you are outdoors, then try again.
              </p>
              <button
                type="button"
                onClick={location.start}
                className={smallButton}
              >
                Try again
              </button>
            </>
          )}
        </section>
      )}

      {/* While you are being followed, the map shows you and the way to the next stop. */}
      <RouteMap
        data={mapData}
        you={location.status === "tracking" ? fix : null}
        goingTo={arrived ? null : target}
      />
    </div>
  );
}
