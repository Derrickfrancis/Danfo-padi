"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/hooks/useLanguage";
import { MAX_NOTE_CHARS } from "@/lib/fare-report";
import {
  parsePaidInput,
  REPORT_MESSAGE_KEYS,
  sendFareReport,
  type ReportableRide,
} from "@/lib/fare-report-client";
import type { LangCode } from "@/lib/i18n";
import { getRiderId } from "@/lib/rider-id";
import { primaryButton } from "@/lib/ui";

const fieldLabel = "text-[13px] font-bold text-muted";
const fieldBox =
  "w-full rounded-field border border-line bg-surface px-4 text-base font-semibold text-ink";

type FareReportFormProps = {
  rides: ReportableRide[]; // the rides in this trip that have a fare
  buttonClassName: string; // so the opening button matches the screen it sits on
  lang?: LangCode; // the language the server built the screen in
};

type Status =
  | { kind: "editing"; error: string | null }
  | { kind: "sending" }
  | { kind: "sent" };

// "Report a wrong fare": a button that opens a short form under it. The person picks the ride,
// types what they paid and may add a note. Nothing about them is sent: no name, no location.
export function FareReportForm({
  rides,
  buttonClassName,
  lang,
}: FareReportFormProps) {
  const t = useT(lang);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [segmentId, setSegmentId] = useState(rides[0]?.id ?? "");
  const [paid, setPaid] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState(""); // the robot trap; people never see it
  const [status, setStatus] = useState<Status>({ kind: "editing", error: null });

  // A trip made only of walking has nothing to report.
  if (rides.length === 0) return null;

  const ride = rides.find((candidate) => candidate.id === segmentId) ?? rides[0];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;

    const amount = parsePaidInput(paid);
    if (amount === null) {
      setStatus({
        kind: "editing",
        error: t("report.badAmount"),
      });
      return;
    }

    setStatus({ kind: "sending" });
    const result = await sendFareReport({
      segmentId: ride.id,
      paid: amount,
      note,
      website,
      rider: getRiderId(),
    });
    setStatus(
      result.ok
        ? { kind: "sent" }
        : { kind: "editing", error: t(REPORT_MESSAGE_KEYS[result.reason]) },
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className={buttonClassName}
      >
        {t("report.button")}
      </button>
    );
  }

  if (status.kind === "sent") {
    return (
      <div role="status" className="rounded-card bg-primary-light p-4">
        <p className="text-sm font-bold text-primary-deep">
          {t("report.sentTitle")}
        </p>
        <p className="mt-1 text-[13px] leading-normal text-muted">
          {t("report.sent")}
        </p>
      </div>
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
          {t("report.button")}
        </h2>
        <p className="mt-1 text-[13px] leading-normal text-muted">
          {t("report.intro")}
        </p>
      </div>

      {rides.length > 1 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-ride`} className={fieldLabel}>
            {t("report.whichRide")}
          </label>
          <select
            id={`${id}-ride`}
            value={ride.id}
            onChange={(event) => setSegmentId(event.target.value)}
            className={`${fieldBox} h-14 cursor-pointer`}
          >
            {rides.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="text-[15px] font-semibold">{ride.label}</p>
      )}
      <p className="-mt-2 text-[13px] text-muted">
        {t("report.shown", { fare: ride.shownFare })}
      </p>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-paid`} className={fieldLabel}>
          {t("report.paid")}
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
          aria-invalid={error !== null && parsePaidInput(paid) === null}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${fieldBox} h-14`}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-note`} className={fieldLabel}>
          {t("report.note")}
        </label>
        <textarea
          id={`${id}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={MAX_NOTE_CHARS}
          rows={3}
          placeholder={t("report.noteExample")}
          className={`${fieldBox} py-3 font-medium`}
        />
        <p className="text-xs text-muted">
          {t("report.noteCount", { count: note.length, max: MAX_NOTE_CHARS })}
        </p>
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
        <button type="submit" disabled={sending} className={primaryButton}>
          {sending ? t("report.sending") : t("report.send")}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setStatus({ kind: "editing", error: null });
          }}
          className="flex min-h-11 items-center justify-center text-sm font-bold text-accent"
        >
          {t("common.cancel")}
        </button>
      </div>

      <p className="text-xs text-muted">
        {t("report.privacyBefore")}{" "}
        <Link href="/privacy" className="font-semibold text-accent underline">
          {t("report.privacyLink")}
        </Link>{" "}
        {t("report.privacyAfter")}
      </p>
    </form>
  );
}
