import type { MessageKey } from "./messages";
import type { RemarkRating } from "./trip-remark";

export type RemarkDraft = {
  rating: RemarkRating;
  comment: string;
  from: string | null; // the first stop of the directions
  to: string | null; // the last stop of the directions
  website: string; // the hidden box only robots fill in
  rider?: string | null; // the phone's random code (src/lib/rider-id.ts), if it has one
};

export type SendRemarkFailure =
  | "network"
  | "rate_limited"
  | "bad_request"
  | "switched_off"
  | "server_error";

export type SendRemarkResult = { ok: true } | { ok: false; reason: SendRemarkFailure };

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

// Builds exactly what is sent: the rating, the comment if there is one, and the two end stops.
export function remarkBody(draft: RemarkDraft): Record<string, unknown> {
  const body: Record<string, unknown> = { rating: draft.rating };
  const comment = draft.comment.trim();
  if (comment !== "") body.comment = comment.slice(0, 1000);
  if (draft.from) body.from = draft.from;
  if (draft.to) body.to = draft.to;
  if (draft.website !== "") body.website = draft.website.slice(0, 200);
  if (draft.rider) body.rider = draft.rider;
  return body;
}

// Sends one remark. Only the status number decides the result.
export async function sendRemark(
  draft: RemarkDraft,
  fetchImpl: FetchLike = (input, init) => fetch(input, init),
): Promise<SendRemarkResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/remarks", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(remarkBody(draft)),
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

export const REMARK_MESSAGE_KEYS: Record<SendRemarkFailure, MessageKey> = {
  network: "report.network",
  rate_limited: "remark.rateLimited",
  bad_request: "remark.badRequest",
  switched_off: "remark.switchedOff",
  server_error: "remark.serverError",
};
