import { z } from "zod";
import type { Segment } from "./domain";

export const MAX_NOTE_CHARS = 200;
export const MAX_PAID_NAIRA = 100_000;

// What the form sends. Strict: anything extra, or the wrong kind of value, is refused.
// "website" is a trap for robots: a person never sees that box, so a robot is the only one who fills it.
const FareReportSchema = z.strictObject({
  segmentId: z.string().regex(/^[a-z0-9_]{1,64}$/),
  paid: z.number().int().min(1).max(MAX_PAID_NAIRA),
  note: z.string().max(1000).optional(),
  website: z.string().max(200).optional(),
});

export type FareReportInput = {
  segmentId: string;
  paid: number;
  note: string | null;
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

  return {
    kind: "report",
    report: { segmentId: parsed.data.segmentId, paid: parsed.data.paid, note },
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
export type FareReportRow = {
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
): FareReportRow {
  return {
    segment_id: report.segmentId,
    paid_naira: report.paid,
    note: report.note,
    time_band: timeBandOf(now),
    unusual: isUnusual(report.paid, segment),
    status: "pending",
  };
}
