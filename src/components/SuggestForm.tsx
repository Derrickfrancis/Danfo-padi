"use client";

import { useState, type FormEvent } from "react";
import { useT } from "@/hooks/useLanguage";
import type { MessageKey } from "@/lib/messages";
import { MAX_PLACE_CHARS, MAX_SUGGESTION_NOTE_CHARS, VEHICLES } from "@/lib/suggestion";
import {
  SUGGESTION_MESSAGE_KEYS,
  sendSuggestion,
  type SuggestionDraft,
  type SuggestionResult,
} from "@/lib/suggestion-client";
import { getRiderId } from "@/lib/rider-id";
import { primaryButton } from "@/lib/ui";

const EMPTY: SuggestionDraft = {
  kind: "ride",
  place: "",
  from: "",
  to: "",
  vehicle: "",
  fare: "",
  note: "",
  website: "",
};

const field =
  "h-[52px] w-full rounded-field border border-line-mid bg-surface px-4 text-base text-ink";
const labelClass = "text-[13px] font-bold text-muted";

// The form for telling us about a stop or a ride we do not have.
export function SuggestForm() {
  const t = useT();
  const [draft, setDraft] = useState<SuggestionDraft>(EMPTY);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SuggestionResult | null>(null);
  const set = (patch: Partial<SuggestionDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const ready =
    draft.kind === "stop"
      ? draft.place.trim() !== ""
      : draft.from.trim() !== "" && draft.to.trim() !== "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    const outcome = await sendSuggestion({ ...draft, rider: getRiderId() });
    setSending(false);
    setResult(outcome);
    if (outcome === "sent") setDraft({ ...EMPTY, kind: draft.kind });
  }

  if (result === "sent") {
    return (
      <div className="flex flex-col gap-4 px-6">
        <p role="status" className="rounded-card bg-primary-light p-4 text-[15px] font-semibold leading-normal">
          {t("suggest.sent")}
        </p>
        <button type="button" className={primaryButton} onClick={() => setResult(null)}>
          {t("suggest.another")}
        </button>
      </div>
    );
  }

  const kinds: { kind: "ride" | "stop"; label: MessageKey }[] = [
    { kind: "ride", label: "suggest.kindRide" },
    { kind: "stop", label: "suggest.kindStop" },
  ];

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 px-6 pb-6">
      <div role="radiogroup" className="grid grid-cols-2 gap-2">
        {kinds.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={draft.kind === kind}
            onClick={() => set({ kind })}
            className={`min-h-11 rounded-pill border text-sm font-bold ${
              draft.kind === kind
                ? "border-transparent bg-primary text-white"
                : "border-line-mid bg-surface text-accent"
            }`}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {draft.kind === "ride" ? (
        <>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("suggest.from")}</span>
            <input className={field} value={draft.from} maxLength={MAX_PLACE_CHARS} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("suggest.to")}</span>
            <input className={field} value={draft.to} maxLength={MAX_PLACE_CHARS} onChange={(e) => set({ to: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("suggest.vehicle")}</span>
            <select
              className={`${field} cursor-pointer`}
              value={draft.vehicle}
              onChange={(e) => set({ vehicle: e.target.value as SuggestionDraft["vehicle"] })}
            >
              <option value="">-</option>
              {VEHICLES.map((v) => (
                <option key={v} value={v}>
                  {t(`suggest.vehicle.${v}` as MessageKey)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("suggest.fare")}</span>
            <input
              className={field}
              inputMode="numeric"
              value={draft.fare}
              maxLength={7}
              onChange={(e) => set({ fare: e.target.value.replace(/[^\d]/g, "") })}
            />
          </label>
        </>
      ) : (
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>{t("suggest.place")}</span>
          <input
            className={field}
            value={draft.place}
            maxLength={MAX_PLACE_CHARS}
            placeholder={t("suggest.placeHint")}
            onChange={(e) => set({ place: e.target.value })}
          />
        </label>
      )}

      <label className="flex flex-col gap-1.5">
        <span className={labelClass}>{t("suggest.note")}</span>
        <textarea
          className="min-h-20 w-full rounded-field border border-line-mid bg-surface px-4 py-3 text-base text-ink"
          value={draft.note}
          maxLength={MAX_SUGGESTION_NOTE_CHARS}
          onChange={(e) => set({ note: e.target.value })}
        />
      </label>

      {/* A box people never see. Only robots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={draft.website} onChange={(e) => set({ website: e.target.value })} />
        </label>
      </div>

      <p className="text-xs leading-normal text-muted">{t("suggest.privacy")}</p>
      {result && (
        <p role="alert" className="text-sm font-semibold text-accent">
          {t(SUGGESTION_MESSAGE_KEYS[result])}
        </p>
      )}
      <button type="submit" className={primaryButton} disabled={!ready || sending}>
        {sending ? t("suggest.sending") : t("suggest.send")}
      </button>
    </form>
  );
}
