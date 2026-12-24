import { z } from "zod";
import type { Segment } from "./domain";

// Who sent a report, scrambled by the server (src/lib/rider-hash.ts). Empty until it is switched on.
export type VoterFields = { rider_hash?: string; network_hash?: string };

const RIDER_CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// The random code a phone keeps (src/lib/rider-id.ts), if it sent a well-formed one.
export const riderCodeOf = (value: string | undefined): string | null =>
  value !== undefined && RIDER_CODE.test(value) ? value.toLowerCase() : null;

// Only the scrambled codes that exist are added, so a row without them is as it always was.
export function voterFields(hashes: { rider_hash: string | null; network_hash: string | null } | undefined): VoterFields {
  const fields: VoterFields = {};
  if (hashes?.rider_hash) fields.rider_hash = hashes.rider_hash;
  if (hashes?.network_hash) fields.network_hash = hashes.network_hash;
  return fields;
}

export const MAX_NOTE_CHARS = 200;
export const MAX_PAID_NAIRA = 100_000;

// What the form sends. Strict: anything extra, or the wrong kind of value, is refused.
// "website" is a trap for robots: a person never sees that box, so a robot is the only one who fills it.
const FareReportSchema = z.strictObject({
  segmentId: z.string().regex(/^[a-z0-9_]{1,64}$/),
  paid: z.number().int().min(1).max(MAX_PAID_NAIRA),
  note: z.string().max(1000).optional(),
  website: z.string().max(200).optional(),
  rider: z.string().max(64).optional(), // the phone's random code, used only to tell riders apart
});

export type FareReportInput = {
  segmentId: string;
  paid: number;
  note: string | null;
  riderCode?: string; // present only when the phone sent a well-formed code
};

export type ParsedReport =
  | { kind: "report"; report: FareReportInput }
  | { kind: "bot" }
  | { kind: "invalid" };

// Tidies a note: control characters and repeated spaces go, and an empty note becomes nothing.
function cleanNote(text: string | undefined): string | null {
  if (text === undefined) return null;
  const cleaned = text
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned === "" ? null : cleaned;
}

// Reads what arrived and says what it is. It never repeats any of it back.
export function parseFareReport(body: unknown): ParsedReport {
  const parsed = FareReportSchema.safeParse(body);
  if (!parsed.success) return { kind: "invalid" };
  if (parsed.data.website !== undefined && parsed.data.website.trim() !== "")
    return { kind: "bot" };

  const note = cleanNote(parsed.data.note);
  if (note !== null && note.length > MAX_NOTE_CHARS) return { kind: "invalid" };

  const riderCode = riderCodeOf(parsed.data.rider);
  return {
    kind: "report",
    report: {
      segmentId: parsed.data.segmentId,
      paid: parsed.data.paid,
      note,
      ...(riderCode ? { riderCode } : {}),
    },
  };
}

export type TimeBand = "morning_rush" | "midday" | "evening_rush" | "night";

// Which part of the day a report was made in, worked out by us from the clock, never typed by the
// person. Lagos is one hour ahead of UTC all year round.
export function timeBandOf(date: Date): TimeBand {
  const hour = (date.getUTCHours() + 1) % 24;
  if (hour >= 6 && hour < 10) return "morning_rush";
  if (hour >= 10 && hour < 16) return "midday";
  if (hour >= 16 && hour < 20) return "evening_rush";
  return "night";
}

// A report far from the range we show is marked so a reviewer looks at it first. It is still saved.
export function isUnusual(
  paid: number,
  segment: Pick<Segment, "fare_min" | "fare_max">,
): boolean {
  return paid > segment.fare_max * 2 || paid < Math.floor(segment.fare_min / 2);
}

// Exactly what is saved in the database, and nothing else. A new report always starts as "pending".
export type FareReportRow = VoterFields & {
  segment_id: string;
  paid_naira: number;
  note: string | null;
  time_band: TimeBand;
  unusual: boolean;
  status: "pending";
};

export function buildReportRow(
  report: FareReportInput,
  segment: Pick<Segment, "fare_min" | "fare_max">,
  now: Date,
  hashes?: { rider_hash: string | null; network_hash: string | null },
): FareReportRow {
  return {
    ...voterFields(hashes),
    segment_id: report.segmentId,
    paid_naira: report.paid,
    note: report.note,
    time_band: timeBandOf(now),
    unusual: isUnusual(report.paid, segment),
    status: "pending",
  };
}
