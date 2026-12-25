"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/hooks/useLanguage";
import { useLocationTracking } from "@/hooks/useLocationTracking";
import { useTripSharing } from "@/hooks/useTripSharing";
import type { ReportableRide } from "@/lib/fare-report-client";
import type { LangCode } from "@/lib/i18n";
import { describeDistance, hasReached, metersTo } from "@/lib/location-tracker";
import {
  nextStepIndex,
  previousStepIndex,
  type NavigationStep,
} from "@/lib/navigation-steps";
import type { TripMapData } from "@/lib/trip-map";
import { setTripSharing } from "@/lib/trip-sharing-store";
import {
  addFix,
  canShare,
  newTripLog,
  type TraceStop,
  type TripLog,
} from "@/lib/trip-trace";
import { primaryButton } from "@/lib/ui";
import { FareReportForm } from "./FareReportForm";
import { RouteMap } from "./RouteMap";
import { TripRemarkForm } from "./TripRemarkForm";
import { TripShareForm } from "./TripShareForm";
import { TripSharingToggle } from "./TripSharingToggle";

const secondaryButton =
  "flex min-h-[52px] flex-1 items-center justify-center rounded-field border border-line-mid bg-surface text-base font-bold text-accent disabled:cursor-not-allowed disabled:opacity-50";

const smallButton =
  "mt-3 flex min-h-11 w-full items-center justify-center rounded-field bg-primary-light text-sm font-bold text-accent";

const choiceButton =
  "flex min-h-11 flex-1 items-center justify-center rounded-field text-sm font-bold";

type NavigationGuideProps = {
  steps: NavigationStep[]; // always ends with the "you have arrived" step
  mapData: TripMapData; // the line and dots for the map
  rides: ReportableRide[]; // the rides with a fare, for "Report a wrong fare" at the end
  lang?: LangCode; // the language the server built the steps in
  plannedStops?: string[]; // the stops the directions go through, for trip sharing
  tripStops?: TraceStop[]; // our stops near the trip, to note which ones the rider passes
};

// Shows one step of the trip at a time, with big text, Back and Next buttons, and the map below.
// If the person chooses, it also follows their position, says how far the next stop is, and shows
// them on the map with a dashed line to that stop.
export function NavigationGuide({
  steps,
  mapData,
  rides,
  lang,
  plannedStops = [],
  tripStops = [],
}: NavigationGuideProps) {
  const t = useT(lang);
  const [index, setIndex] = useState(0);
  const sharing = useTripSharing();
  const [log, setLog] = useState<TripLog | null>(null);
  // Only the bus stops passed are kept, and only for a rider who said yes to trip sharing.
  const canRecord = sharing === "yes" && plannedStops.length >= 2;
  const location = useLocationTracking((position) => {
    if (!canRecord) return;
    const now = Date.now();
    setLog((current) => addFix(current ?? newTripLog(now), position, now, tripStops));
  });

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
          {arrived
            ? t("navigation.finished")
            : t("navigation.step", { n: index + 1, total: stepsToDo })}
        </p>
      </div>

      <div
        role="progressbar"
        aria-label={t("navigation.progress")}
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
        className="rounded-card border-2 border-accent p-5"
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
            {t("navigation.lookAt", { stop: target.name })}
          </p>
          <button type="button" onClick={goNext} className={smallButton}>
            {t("navigation.yesNext")}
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
          {t("common.back")}
        </button>
        {arrived ? (
          <Link href="/home" className={`${primaryButton} flex-1`}>
            {t("common.backHome")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={goNext}
            className={`${primaryButton} flex-1`}
          >
            {t("navigation.next")}
          </button>
        )}
      </div>

      {arrived && (
        <TripRemarkForm
          from={plannedStops[0] ?? null}
          to={plannedStops.at(-1) ?? null}
          lang={lang}
        />
      )}

      {arrived && canRecord && log && canShare(log) && (
        <TripShareForm planned={plannedStops} log={log} lang={lang} />
      )}

      {arrived && (
        <FareReportForm
          lang={lang}
          rides={rides}
          buttonClassName={`${secondaryButton} flex-none`}
        />
      )}

      {/* Asked once, the first time someone uses directions. */}
      {!arrived && sharing === "unasked" && plannedStops.length >= 2 && (
        <section
          aria-labelledby="share-heading"
          className="rounded-card bg-primary-light p-4"
        >
          <h2 id="share-heading" className="text-sm font-bold text-primary-deep">
            {t("trip.askTitle")}
          </h2>
          <p className="mt-1 text-[13px] leading-normal text-muted">
            {t("trip.askText")}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTripSharing("yes");
                if (location.status !== "tracking" && location.status !== "searching")
                  location.start();
              }}
              className={`${choiceButton} bg-primary text-white`}
            >
              {t("trip.yes")}
            </button>
            <button
              type="button"
              onClick={() => setTripSharing("no")}
              className={`${choiceButton} border border-line-mid bg-surface text-accent`}
            >
              {t("trip.no")}
            </button>
          </div>
        </section>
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
            {t("navigation.yourLocation")}
          </h2>

          {location.status === "off" && (
            <>
              <p className="mt-1 text-[13px] leading-normal text-muted">
                {t("navigation.followIntro")}
              </p>
              <button
                type="button"
                onClick={location.start}
                className={smallButton}
              >
                {t("navigation.follow")}
              </button>
            </>
          )}

          {location.status === "searching" && (
            <>
              <p role="status" className="mt-1 text-[13px] text-muted">
                {t("navigation.finding")}
              </p>
              <button
                type="button"
                onClick={location.stop}
                className={smallButton}
              >
                {t("navigation.stop")}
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
                      t,
                    )
                  : t("navigation.following")}
              </p>
              <p className="mt-1 text-[13px] text-muted">{t("navigation.accuracy", { m: Math.round(fix.accuracy) })}</p>
              <button
                type="button"
                onClick={location.stop}
                className={smallButton}
              >
                {t("navigation.stop")}
              </button>
            </>
          )}

          {location.status === "denied" && (
            <>
              <p
                role="alert"
                className="mt-1 text-[13px] leading-normal text-muted"
              >
                {t("navigation.denied")}
              </p>
              <button
                type="button"
                onClick={location.start}
                className={smallButton}
              >
                {t("common.tryAgain")}
              </button>
            </>
          )}

          {location.status === "unavailable" && (
            <>
              <p
                role="alert"
                className="mt-1 text-[13px] leading-normal text-muted"
              >
                {t("navigation.unavailable")}
              </p>
              <button
                type="button"
                onClick={location.start}
                className={smallButton}
              >
                {t("common.tryAgain")}
              </button>
            </>
          )}

          {sharing !== "unasked" && plannedStops.length >= 2 && (
            <TripSharingToggle lang={lang} className="mt-2" />
          )}
        </section>
      )}

      {/* While you are being followed, the map shows you and the way to the next stop. */}
      <RouteMap
        lang={lang}
        data={mapData}
        you={location.status === "tracking" ? fix : null}
        goingTo={arrived ? null : target}
      />
    </div>
  );
}
