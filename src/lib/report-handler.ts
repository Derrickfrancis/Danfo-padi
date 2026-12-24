import type { Segment } from "./domain";
import {
  buildReportRow,
  parseFareReport,
  type FareReportRow,
} from "./fare-report";

export type ReportOutcome = {
  status: 201 | 400 | 429 | 502 | 503;
  body: { ok: boolean; message: string };
};

type ReportRequest = {
  body: unknown; // what the person sent, already read as JSON
  allowed: boolean; // false when this client has sent too many
  now: Date;
  segments: readonly Segment[]; // the rides we know, to check the report is about a real one
  insert: ((row: FareReportRow) => Promise<boolean>) | null; // null when the database is switched off
  // Scrambles who sent it (src/lib/rider-hash.ts), so the automatic review can count riders.
  hashes?: (riderCode: string | null) => { rider_hash: string | null; network_hash: string | null };
};

const reply = (
  status: ReportOutcome["status"],
  ok: boolean,
  message: string,
): ReportOutcome => ({
  status,
  body: { ok, message },
});

// Decides what to do with one fare report. Every answer is a short fixed sentence: nothing the
// person sent is ever repeated back.
export async function handleFareReport({
  body,
  allowed,
  now,
  segments,
  insert,
  hashes,
}: ReportRequest): Promise<ReportOutcome> {
  if (!allowed)
    return reply(429, false, "Too many reports. Please wait a few minutes.");
  if (insert === null)
    return reply(503, false, "Fare reports are not switched on yet.");

  const parsed = parseFareReport(body);
  if (parsed.kind === "invalid")
    return reply(400, false, "That report could not be read.");
  // A robot gets the same friendly answer as a person, and nothing is saved.
  if (parsed.kind === "bot")
    return reply(201, true, "Thank you. Your report was received.");

  // The report must be about a ride we really have. Walks have no fare, so they cannot be reported.
  const segment = segments.find(
    (candidate) =>
      candidate.id === parsed.report.segmentId && candidate.mode !== "walk",
  );
  if (!segment) return reply(400, false, "That report could not be read.");

  const saved = await insert(buildReportRow(parsed.report, segment, now, hashes?.(parsed.report.riderCode ?? null)));
  return saved
    ? reply(201, true, "Thank you. Your report was received.")
    : reply(
        502,
        false,
        "We could not save your report. Please try again later.",
      );
}
