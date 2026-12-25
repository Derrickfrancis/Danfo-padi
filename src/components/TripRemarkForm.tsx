"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/hooks/useLanguage";
import type { LangCode } from "@/lib/i18n";
import { REMARK_MESSAGE_KEYS, sendRemark } from "@/lib/remark-client";
import { getRiderId } from "@/lib/rider-id";
import { MAX_REMARK_CHARS, REMARK_RATINGS, type RemarkRating } from "@/lib/trip-remark";
import { primaryButton } from "@/lib/ui";

const fieldLabel = "text-[13px] font-bold text-muted";

type TripRemarkFormProps = {
  from: string | null; // the first stop of the directions
  to: string | null; // the last stop of the directions
  lang?: LangCode;
};

type Status =
  | { kind: "editing"; error: string | null }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "skipped" };

// The end of every trip: "Thank you, Padi!", then how the trip went and any remarks. Nothing is sent
// unless the rider presses Send.
export function TripRemarkForm({ from, to, lang }: TripRemarkFormProps) {
  const t = useT(lang);
  const id = useId();
  const [rating, setRating] = useState<RemarkRating | null>(null);
  const [comment, setComment] = useState("");
  const [website, setWebsite] = useState(""); // the robot trap; people never see it
  const [status, setStatus] = useState<Status>({ kind: "editing", error: null });

  const thanks = (
    <div className="rounded-card bg-primary p-5 text-center text-white">
      <p className="text-2xl font-extrabold">{t("remark.thanksTitle")}</p>
      <p className="mt-1 text-sm leading-normal opacity-90">{t("remark.thanksText")}</p>
    </div>
  );

  if (status.kind === "skipped") return thanks;
  if (status.kind === "sent")
    return (
      <>
        {thanks}
        <p role="status" className="rounded-card bg-primary-light p-4 text-sm font-bold text-primary-deep">
          {t("remark.sent")}
        </p>
      </>
    );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending" || rating === null) return;
    setStatus({ kind: "sending" });
    const result = await sendRemark({
      rating,
      comment,
      from,
      to,
      website,
      rider: getRiderId(),
    });
    setStatus(
      result.ok
        ? { kind: "sent" }
        : { kind: "editing", error: t(REMARK_MESSAGE_KEYS[result.reason]) },
    );
  }

  const sending = status.kind === "sending";
  const error = status.kind === "editing" ? status.error : null;

  return (
    <>
      {thanks}
      <form
        onSubmit={submit}
        noValidate
        aria-labelledby={`${id}-title`}
        className="flex flex-col gap-4 rounded-card border border-line-mid p-4"
      >
        <fieldset className="flex flex-col gap-2">
          <legend id={`${id}-title`} className="mb-1.5 text-base font-extrabold">
            {t("remark.title")}
          </legend>
          <div className="flex gap-2">
            {REMARK_RATINGS.map((option) => (
              <label
                key={option}
                className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-pill border px-3 text-center text-sm font-bold ${
                  rating === option
                    ? "border-accent bg-primary text-white"
                    : "border-line-mid bg-surface text-ink"
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-rating`}
                  value={option}
                  checked={rating === option}
                  onChange={() => setRating(option)}
                  className="sr-only"
                />
                {t(`remark.${option}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-comment`} className={fieldLabel}>
            {t("remark.comment")}
          </label>
          <textarea
            id={`${id}-comment`}
            rows={3}
            maxLength={MAX_REMARK_CHARS}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
            className="w-full rounded-field border border-line bg-surface px-4 py-3 text-base font-semibold text-ink"
          />
          <p id={`${id}-hint`} className="text-xs leading-normal text-muted">
            {t("remark.commentHint")}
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
          <button
            type="submit"
            disabled={sending || rating === null}
            className={`${primaryButton} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {sending ? t("remark.sending") : t("remark.send")}
          </button>
          <button
            type="button"
            onClick={() => setStatus({ kind: "skipped" })}
            className="flex min-h-11 items-center justify-center text-sm font-bold text-accent"
          >
            {t("remark.skip")}
          </button>
        </div>

        <p className="text-xs">
          <Link href="/privacy#remarks" className="font-semibold text-accent underline">
            {t("remark.howItWorks")}
          </Link>
        </p>
      </form>
    </>
  );
}
