import type { Segment } from "./domain";
import { MAX_NOTE_CHARS, MAX_PAID_NAIRA } from "./fare-report";
import { english, type MessageKey, type Translate } from "./messages";
import { describeRide, formatLegFare } from "./trip-format";

// One ride a person can report a fare for. Walks are free, so they never appear.
export type ReportableRide = { id: string; label: string; shownFare: string };

// The rides in a trip that have a fare, in the order they are taken, each listed once, named in the
// chosen language.
export function reportableRides(
  legs: readonly Segment[],
  t: Translate = english,
  stopName?: (id: string) => string | undefined,
): ReportableRide[] {
  const rides: ReportableRide[] = [];
  for (const leg of legs) {
    if (leg.mode === "walk" || rides.some((ride) => ride.id === leg.id))
      continue;
    rides.push({
      id: leg.id,
      label: `${t(`mode.${leg.mode}`)}: ${describeRide(leg, t, stopName)}`.slice(
        0,
        160,
      ),
      shownFare: formatLegFare(leg, t),
    });
  }
  return rides;
}

// Reads the amount box. People type "N500", "₦1,200" or " 300 ", so the naira sign, commas and
// spaces are allowed; anything else, or an amount outside what the server accepts, is refused.
export function parsePaidInput(text: string): number | null {
  const cleaned = text.replace(/[\s,\u20A6]/g, "").replace(/^n/i, "");
  if (!/^\d{1,6}$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return amount >= 1 && amount <= MAX_PAID_NAIRA ? amount : null;
}

export type FareReportDraft = {
  segmentId: string;
  paid: number;
  note: string;
  website: string; // the hidden box only robots fill in
  rider?: string | null; // the phone's random code (src/lib/rider-id.ts), if it has one
};

export type SendReportFailure =
  | "network"
  | "rate_limited"
  | "bad_request"
  | "switched_off"
  | "server_error";

export type SendReportResult =
  | { ok: true }
  | { ok: false; reason: SendReportFailure };

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

// Sends one fare report to our server. Only the status number decides the result: the screen
// shows its own fixed sentences, so nothing the server says is ever put on the page.
export async function sendFareReport(
  draft: FareReportDraft,
  fetchImpl: FetchLike = (input, init) => fetch(input, init),
): Promise<SendReportResult> {
  const note = draft.note.trim().slice(0, MAX_NOTE_CHARS);
  const body: Record<string, unknown> = {
    segmentId: draft.segmentId,
    paid: draft.paid,
  };
  if (note !== "") body.note = note;
  if (draft.website !== "") body.website = draft.website.slice(0, 200);
  if (draft.rider) body.rider = draft.rider;

  let response: Response;
  try {
    response = await fetchImpl("/api/reports", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, reason: "network" };
  }

  if (response.status === 201) return { ok: true };
  if (response.status === 429) return { ok: false, reason: "rate_limited" };
  if (response.status === 503) return { ok: false, reason: "switched_off" };
  if (response.status >= 400 && response.status < 500)
    return { ok: false, reason: "bad_request" };
  return { ok: false, reason: "server_error" };
}

// The phrase the screen shows for each result.
export const REPORT_MESSAGE_KEYS: Record<SendReportFailure | "sent", MessageKey> =
  {
    sent: "report.sent",
    network: "report.network",
    rate_limited: "report.rateLimited",
    bad_request: "report.badRequest",
    switched_off: "report.switchedOff",
    server_error: "report.serverError",
  };

// What the screen says for each result, in English.
export const REPORT_MESSAGES: Record<SendReportFailure | "sent", string> = {
  sent: "Thank you. Your report was received. The fare changes once several riders report the same amount.",
  network: "Could not reach Danfo Padi. Check your connection and try again.",
  rate_limited: "You have sent several reports. Please wait a few minutes.",
  bad_request: "That report could not be sent. Check the amount and try again.",
  switched_off: "Fare reports are not switched on yet. Please try again later.",
  server_error: "We could not save your report. Please try again later.",
};
