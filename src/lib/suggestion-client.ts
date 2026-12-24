import type { MessageKey } from "./messages";
import {
  MAX_PLACE_CHARS,
  MAX_SUGGESTION_NOTE_CHARS,
  type Vehicle,
} from "./suggestion";

export type SuggestionDraft = {
  kind: "stop" | "ride";
  place: string;
  from: string;
  to: string;
  vehicle: Vehicle | "";
  fare: string; // as typed
  note: string;
  website: string; // the robot trap
  rider?: string | null; // the phone's random code (src/lib/rider-id.ts), if it has one
};

export type SuggestionResult =
  | "sent"
  | "network"
  | "rateLimited"
  | "badRequest"
  | "switchedOff"
  | "serverError";

export const SUGGESTION_MESSAGE_KEYS: Record<SuggestionResult, MessageKey> = {
  sent: "suggest.sent",
  network: "suggest.network",
  rateLimited: "suggest.rateLimited",
  badRequest: "suggest.badRequest",
  switchedOff: "suggest.switchedOff",
  serverError: "suggest.serverError",
};

// Only what the chosen kind needs is sent, trimmed to the limits the server checks.
export function suggestionBody(d: SuggestionDraft): Record<string, unknown> | null {
  const cut = (t: string, max: number) => t.trim().slice(0, max);
  const body: Record<string, unknown> = { kind: d.kind };
  if (d.kind === "stop") {
    const place = cut(d.place, MAX_PLACE_CHARS);
    if (place === "") return null;
    body.place = place;
  } else {
    const from = cut(d.from, MAX_PLACE_CHARS);
    const to = cut(d.to, MAX_PLACE_CHARS);
    if (from === "" || to === "") return null;
    body.from = from;
    body.to = to;
    if (d.vehicle !== "") body.vehicle = d.vehicle;
    const fare = Number(d.fare.replace(/[^\d]/g, ""));
    if (d.fare.trim() !== "" && Number.isInteger(fare) && fare >= 1 && fare <= 100_000)
      body.fare = fare;
  }
  const note = cut(d.note, MAX_SUGGESTION_NOTE_CHARS);
  if (note !== "") body.note = note;
  if (d.website !== "") body.website = d.website.slice(0, 200);
  if (d.rider) body.rider = d.rider;
  return body;
}

// Sends a suggestion. Only the status number decides what the screen says.
export async function sendSuggestion(
  d: SuggestionDraft,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<SuggestionResult> {
  const body = suggestionBody(d);
  if (body === null) return "badRequest";
  let response: Response;
  try {
    response = await fetchImpl("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return "network";
  }
  if (response.status === 201) return "sent";
  if (response.status === 429) return "rateLimited";
  if (response.status === 503) return "switchedOff";
  if (response.status >= 400 && response.status < 500) return "badRequest";
  return "serverError";
}
