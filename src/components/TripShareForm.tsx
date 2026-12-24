"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/hooks/useLanguage";
import { parsePaidInput } from "@/lib/fare-report-client";
import type { LangCode } from "@/lib/i18n";
import { getRiderId } from "@/lib/rider-id";
import { sendTrip, TRIP_MESSAGE_KEYS } from "@/lib/trip-client";
import { TRIP_VEHICLES, type TripVehicle } from "@/lib/trip-report";
import type { TripLog } from "@/lib/trip-trace";
import { primaryButton } from "@/lib/ui";

const fieldLabel = "text-[13px] font-bold text-muted";
const fieldBox =
  "w-full rounded-field border border-line bg-surface px-4 text-base font-semibold text-ink";

type TripShareFormProps = {
  planned: string[]; // the stops the directions showed
  log: TripLog; // the stops this phone passed
  lang?: LangCode;
};

type Status =
  | { kind: "editing"; error: string | null }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "skipped" };

// At the end of a trip a rider chose to share: which vehicle, what they paid, then Send or Don't
// send. Nothing leaves the phone unless they press Send.
export function TripShareForm({ planned, log, lang }: TripShareFormProps) {
  const t = useT(lang);
  const id = useId();
  const [vehicle, setVehicle] = useState<TripVehicle | null>(null);
  const [paid, setPaid] = useState("");
  const [website, setWebsite] = useState(""); // the robot trap; people never see it
  const [status, setStatus] = useState<Status>({ kind: "editing", error: null });

  if (status.kind === "skipped") return null;
  if (status.kind === "sent")
    return (
      <div role="status" className="rounded-card bg-primary-light p-4">
        <p className="text-sm font-bold text-primary-deep">{t("trip.sentTitle")}</p>
        <p className="mt-1 text-[13px] leading-normal text-muted">{t("trip.sent")}</p>
      </div>
    );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending" || vehicle === null) return;
    const amount = paid.trim() === "" ? null : parsePaidInput(paid);
    if (paid.trim() !== "" && amount === null) {
      setStatus({ kind: "editing", error: t("report.badAmount") });
      return;
    }
    setStatus({ kind: "sending" });
    const result = await sendTrip({
      planned,
      log,
      vehicle,
      paid: amount,
      website,
      rider: getRiderId(),
    });
    setStatus(
      result.ok
        ? { kind: "sent" }
        : { kind: "editing", error: t(TRIP_MESSAGE_KEYS[result.reason]) },
    );
  }

  const sending = status.kind === "sending";
  const error = status.kind === "editing" ? status.error : null;

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 rounded-card border border-line-mid p-4"
    >
      <div>
        <h2 id={`${id}-title`} className="text-base font-extrabold">
          {t("trip.finishTitle")}
        </h2>
        <p className="mt-1 text-[13px] leading-normal text-muted">
          {t("trip.finishText", { n: log.passed.length })}
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${fieldLabel} mb-1.5`}>{t("trip.vehicle")}</legend>
        <div className="flex flex-wrap gap-2">
          {TRIP_VEHICLES.map((option) => (
            <label
              key={option}
              className={`flex min-h-11 cursor-pointer items-center rounded-pill border px-4 text-sm font-bold ${
                vehicle === option
                  ? "border-accent bg-primary text-white"
                  : "border-line-mid bg-surface text-ink"
              }`}
            >
              <input
                type="radio"
                name={`${id}-vehicle`}
                value={option}
                checked={vehicle === option}
                onChange={() => setVehicle(option)}
                className="sr-only"
              />
              {t(`trip.vehicle.${option}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-paid`} className={fieldLabel}>
          {t("trip.paid")}
        </label>
        <input
          id={`${id}-paid`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={9}
          value={paid}
          onChange={(event) => setPaid(event.target.value)}
          placeholder={t("report.paidExample")}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${fieldBox} h-14`}
        />
      </div>

      {/* Hidden from people and screen readers. Only a robot fills it in. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input
          id={`${id}-website`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="rounded-chip bg-primary-light px-3.5 py-2.5 text-[13px] font-semibold text-primary-deep"
        >
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={sending || vehicle === null}
          className={`${primaryButton} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {sending ? t("trip.sending") : t("trip.send")}
        </button>
        <button
          type="button"
          onClick={() => setStatus({ kind: "skipped" })}
          className="flex min-h-11 items-center justify-center text-sm font-bold text-accent"
        >
          {t("trip.skip")}
        </button>
      </div>

      <p className="text-xs">
        <Link href="/privacy#trip-sharing" className="font-semibold text-accent underline">
          {t("trip.howItWorks")}
        </Link>
      </p>
    </form>
  );
}
