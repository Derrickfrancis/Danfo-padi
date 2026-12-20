import { z } from "zod";
import type { TimeBand } from "./fare-report";

export type ReportStatus = "pending" | "approved" | "rejected";

// One row of the fare_reports table, exactly as the database keeps it.
const RecordSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string().min(1).max(64),
  segment_id: z.string().regex(/^[a-z0-9_]{1,64}$/),
  paid_naira: z.number().int().min(1).max(100_000),
  note: z.string().max(200).nullable(),
  time_band: z.enum(["morning_rush", "midday", "evening_rush", "night"]),
  unusual: z.boolean(),
  status: z.enum(["pending", "approved", "rejected"]),
});

export type ReportRecord = z.infer<typeof RecordSchema>;

// Reads what the database sent back. A row that does not fit is skipped and counted, never trusted.
export function parseRecords(json: unknown): {
  records: ReportRecord[];
  skipped: number;
} {
  if (!Array.isArray(json)) return { records: [], skipped: 0 };
  const records: ReportRecord[] = [];
  let skipped = 0;
  for (const row of json) {
    const parsed = RecordSchema.safeParse(row);
    if (parsed.success) records.push(parsed.data);
    else skipped += 1;
  }
  return { records, skipped };
}

// ---------- Numbers ----------

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

export type RideSummary = {
  segmentId: string;
  count: number;
  median: number;
  lowest: number;
  highest: number;
  unusualCount: number;
  byBand: Partial<Record<TimeBand, { count: number; median: number }>>;
};

// How many reports a ride needs before we suggest changing a fare. One or two can be a bad day.
export const MIN_REPORTS_FOR_ADVICE = 3;

// One summary for each ride that has reports, the most-reported first.
export function summariseByRide(
  records: readonly ReportRecord[],
): RideSummary[] {
  const groups = new Map<string, ReportRecord[]>();
  for (const record of records) {
    const group = groups.get(record.segment_id);
    if (group) group.push(record);
    else groups.set(record.segment_id, [record]);
  }

  const summaries: RideSummary[] = [];
  for (const [segmentId, group] of groups) {
    const amounts = group.map((record) => record.paid_naira);
    const byBand: RideSummary["byBand"] = {};
    for (const band of [
      "morning_rush",
      "midday",
      "evening_rush",
      "night",
    ] as const) {
      const inBand = group
        .filter((record) => record.time_band === band)
        .map((record) => record.paid_naira);
      if (inBand.length > 0)
        byBand[band] = { count: inBand.length, median: median(inBand) };
    }
    summaries.push({
      segmentId,
      count: group.length,
      median: median(amounts),
      lowest: Math.min(...amounts),
      highest: Math.max(...amounts),
      unusualCount: group.filter((record) => record.unusual).length,
      byBand,
    });
  }
  return summaries.sort(
    (a, b) => b.count - a.count || a.segmentId.localeCompare(b.segmentId),
  );
}

type ShownRange = { fare_min: number; fare_max: number };

// A plain sentence comparing what riders paid with the range we show.
export function adviceFor(
  summary: RideSummary,
  shown: ShownRange | undefined,
): string {
  if (!shown) return "We do not have this ride in our data any more.";
  if (summary.count < MIN_REPORTS_FOR_ADVICE) {
    return `Only ${summary.count} approved so far. Wait for ${MIN_REPORTS_FOR_ADVICE} before changing anything.`;
  }
  if (summary.median < shown.fare_min)
    return "The middle fare is BELOW what we show. Consider lowering the range.";
  if (summary.median > shown.fare_max)
    return "The middle fare is ABOVE what we show. Consider raising the range.";
  return "The middle fare is inside what we show. No change needed.";
}

// ---------- Short codes, so you never type a long id ----------

export const SHORT_CODE_LENGTH = 8;
export const shortCode = (id: string) => id.slice(0, SHORT_CODE_LENGTH);

// Turns the short codes you typed into full ids, but only from the list you were just shown. A code
// that matches nothing, or more than one report, stops everything: nothing is guessed.
export function resolveIds(
  codes: readonly string[],
  shown: readonly { id: string }[],
): { ids: string[] } | { error: string } {
  if (codes.length === 0)
    return {
      error: "Say which reports, using the 8-character codes from the list.",
    };
  if (codes.length > 50) return { error: "Please do 50 or fewer at a time." };

  const ids: string[] = [];
  for (const code of codes) {
    if (!/^[0-9a-f]{8}$/i.test(code))
      return { error: "Codes are 8 letters and digits, like 3f2a91bc." };
    const matches = shown.filter((record) =>
      record.id.startsWith(code.toLowerCase()),
    );
    if (matches.length !== 1)
      return {
        error: `The code ${code} does not match exactly one pending report.`,
      };
    if (!ids.includes(matches[0].id)) ids.push(matches[0].id);
  }
  return { ids };
}

// ---------- Talking to the database ----------

export type RestConfig = { url: string; secretKey: string };

const headersFor = (
  config: RestConfig,
  extra: Record<string, string> = {},
) => ({ apikey: config.secretKey, ...extra });

// Gets reports with one status, oldest first. Returns nothing at all if the request fails.
export async function fetchReports(
  config: RestConfig,
  status: ReportStatus,
  fetchImpl: typeof fetch = fetch,
): Promise<{ records: ReportRecord[]; skipped: number } | null> {
  try {
    const url = `${config.url}/rest/v1/fare_reports?select=*&status=eq.${status}&order=created_at.asc&limit=200`;
    const response = await fetchImpl(url, {
      headers: headersFor(config),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return parseRecords(await response.json());
  } catch {
    return null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Changes the status of reports. Only full ids are accepted, so nothing can be slipped into the address.
export async function setStatus(
  config: RestConfig,
  ids: readonly string[],
  status: "approved" | "rejected",
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (ids.length === 0 || ids.length > 50 || !ids.every((id) => UUID.test(id)))
    return false;
  try {
    const response = await fetchImpl(
      `${config.url}/rest/v1/fare_reports?id=in.(${ids.join(",")})&status=eq.pending`,
      {
        method: "PATCH",
        headers: headersFor(config, {
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        }),
        body: JSON.stringify({ status }),
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

// ---------- What is printed ----------

// Text from a rider is printed in your terminal, so anything that could change how the terminal
// behaves or hide what is really written is removed first.
export function safeText(text: string, max = 80): string {
  return text
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

const BAND_NAMES: Record<TimeBand, string> = {
  morning_rush: "morning rush",
  midday: "midday",
  evening_rush: "evening rush",
  night: "night",
};

const naira = (value: number) => `\u20A6${value.toLocaleString("en-US")}`;
const shownText = (shown: ShownRange | undefined) =>
  shown
    ? `we show ${shown.fare_min === shown.fare_max ? naira(shown.fare_min) : `${naira(shown.fare_min)}-${naira(shown.fare_max)}`}`
    : "not in our data";

type Describe = (segmentId: string) => string;
type Shown = (segmentId: string) => ShownRange | undefined;

// The list of reports waiting for a decision, grouped by ride.
export function formatPending(
  records: readonly ReportRecord[],
  describe: Describe,
  shown: Shown,
): string[] {
  if (records.length === 0) return ["No reports are waiting."];
  const lines: string[] = [];
  for (const summary of summariseByRide(records)) {
    lines.push(
      "",
      `${safeText(describe(summary.segmentId), 100)}  (${shownText(shown(summary.segmentId))})`,
    );
    for (const record of records.filter(
      (candidate) => candidate.segment_id === summary.segmentId,
    )) {
      const flag = record.unusual ? "  UNUSUAL" : "";
      const note = record.note ? `  "${safeText(record.note)}"` : "";
      lines.push(
        `  ${shortCode(record.id)}  ${naira(record.paid_naira)}  ${BAND_NAMES[record.time_band]}${flag}${note}`,
      );
    }
  }
  lines.push(
    "",
    `${records.length} waiting. Approve or reject with the 8-character codes.`,
  );
  return lines;
}

// How the approved reports compare with the fares we show, ride by ride.
export function formatApproved(
  records: readonly ReportRecord[],
  describe: Describe,
  shown: Shown,
): string[] {
  if (records.length === 0) return ["No reports have been approved yet."];
  const lines: string[] = [];
  for (const summary of summariseByRide(records)) {
    lines.push(
      "",
      `${safeText(describe(summary.segmentId), 100)}  (${shownText(shown(summary.segmentId))})`,
      `  ${summary.count} approved. Middle ${naira(summary.median)}, from ${naira(summary.lowest)} to ${naira(summary.highest)}.`,
    );
    for (const [band, stats] of Object.entries(summary.byBand)) {
      lines.push(
        `    ${BAND_NAMES[band as TimeBand]}: middle ${naira(stats.median)} (${stats.count})`,
      );
    }
    lines.push(`  ${adviceFor(summary, shown(summary.segmentId))}`);
  }
  return lines;
}
