import type { MessageKey } from "./messages";
import type { TripVehicle } from "./trip-report";
import type { TripLog } from "./trip-trace";

export type TripDraft = {
  planned: string[]; // the stops the directions showed
  log: TripLog; // the stops really passed
  vehicle: TripVehicle;
  paid: number | null;
  website: string; // the hidden box only robots fill in
  rider?: string | null; // the phone's random code (src/lib/rider-id.ts), if it has one
};

export type SendTripFailure =
  | "network"
  | "rate_limited"
  | "bad_request"
  | "switched_off"
  | "server_error";

export type SendTripResult = { ok: true } | { ok: false; reason: SendTripFailure };

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

// Builds exactly what is sent: stop names and minutes, the vehicle and the fare. No position.
export function tripBody(draft: TripDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {
    planned: draft.planned.slice(0, 60),
    passed: draft.log.passed.slice(0, 60),
    vehicle: draft.vehicle,
  };
  if (draft.paid !== null) body.paid = draft.paid;
  if (draft.website !== "") body.website = draft.website.slice(0, 200);
  if (draft.rider) body.rider = draft.rider;
  return body;
}

// Sends one shared trip. Only the status number decides the result.
export async function sendTrip(
  draft: TripDraft,
  fetchImpl: FetchLike = (input, init) => fetch(input, init),
): Promise<SendTripResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(tripBody(draft)),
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

export const TRIP_MESSAGE_KEYS: Record<SendTripFailure, MessageKey> = {
  network: "report.network",
  rate_limited: "trip.rateLimited",
  bad_request: "trip.badRequest",
  switched_off: "trip.switchedOff",
  server_error: "trip.serverError",
};
