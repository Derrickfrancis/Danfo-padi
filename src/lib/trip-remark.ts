import { z } from "zod";
import { riderCodeOf, voterFields, type VoterFields } from "./fare-report";

// A remark a rider leaves at the end of a trip: how it went, and a few words if they want. With it
// come the first and last stop of the directions, so we know which trip it is about. No position,
// name, phone number or time of day is sent or saved.

export const REMARK_RATINGS = ["good", "okay", "bad"] as const;
export type RemarkRating = (typeof REMARK_RATINGS)[number];

export const MAX_REMARK_CHARS = 280;

const STOP_ID = z.string().regex(/^stop_[a-z0-9_]{1,59}$/);

const RemarkSchema = z.strictObject({
  rating: z.enum(REMARK_RATINGS),
  comment: z.string().max(1000).optional(),
  from: STOP_ID.optional(),
  to: STOP_ID.optional(),
  website: z.string().max(200).optional(),
  rider: z.string().max(64).optional(),
});

export type RemarkInput = {
  rating: RemarkRating;
  comment: string | null;
  from: string | null;
  to: string | null;
  riderCode: string | null;
};

export type ParsedRemark =
  | { kind: "remark"; remark: RemarkInput }
  | { kind: "bot" }
  | { kind: "invalid" };

// Control characters and repeated spaces go, and an empty comment becomes nothing.
export function cleanComment(text: string | undefined): string | null {
  if (text === undefined) return null;
  const cleaned = text
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned === "" ? null : cleaned;
}

// Reads what arrived. The stops, when sent, must be ones we have.
export function parseRemark(body: unknown, knownStops: ReadonlySet<string>): ParsedRemark {
  const parsed = RemarkSchema.safeParse(body);
  if (!parsed.success) return { kind: "invalid" };
  const data = parsed.data;
  if (data.website !== undefined && data.website.trim() !== "") return { kind: "bot" };
  const comment = cleanComment(data.comment);
  if (comment !== null && [...comment].length > MAX_REMARK_CHARS) return { kind: "invalid" };
  for (const stop of [data.from, data.to])
    if (stop !== undefined && !knownStops.has(stop)) return { kind: "invalid" };
  return {
    kind: "remark",
    remark: {
      rating: data.rating,
      comment,
      from: data.from ?? null,
      to: data.to ?? null,
      riderCode: riderCodeOf(data.rider),
    },
  };
}

// Exactly what is saved. It matches supabase/trip_remarks.sql.
export type RemarkRow = VoterFields & {
  rating: RemarkRating;
  comment: string | null;
  from_stop: string | null;
  to_stop: string | null;
};

export function buildRemarkRow(
  remark: RemarkInput,
  hashes?: { rider_hash: string | null; network_hash: string | null },
): RemarkRow {
  return {
    ...voterFields(hashes),
    rating: remark.rating,
    comment: remark.comment,
    from_stop: remark.from,
    to_stop: remark.to,
  };
}

export type RemarkOutcome = {
  status: 201 | 400 | 429 | 502 | 503;
  body: { ok: boolean; message: string };
};

const reply = (status: RemarkOutcome["status"], ok: boolean, message: string): RemarkOutcome => ({
  status,
  body: { ok, message },
});

// Decides what to do with one remark. Nothing the phone sent is repeated back.
export async function handleRemark({
  body,
  allowed,
  knownStops,
  insert,
  hashes,
}: {
  body: unknown;
  allowed: boolean;
  knownStops: ReadonlySet<string>;
  insert: ((row: RemarkRow) => Promise<boolean>) | null;
  hashes?: (riderCode: string | null) => { rider_hash: string | null; network_hash: string | null };
}): Promise<RemarkOutcome> {
  if (!allowed) return reply(429, false, "Too many remarks. Please wait a few minutes.");
  if (insert === null) return reply(503, false, "Remarks are not switched on yet.");
  const parsed = parseRemark(body, knownStops);
  if (parsed.kind === "invalid") return reply(400, false, "That remark could not be read.");
  if (parsed.kind === "bot") return reply(201, true, "Thank you. Your remark was received.");
  const saved = await insert(buildRemarkRow(parsed.remark, hashes?.(parsed.remark.riderCode)));
  return saved
    ? reply(201, true, "Thank you. Your remark was received.")
    : reply(502, false, "We could not save your remark. Please try again later.");
}
