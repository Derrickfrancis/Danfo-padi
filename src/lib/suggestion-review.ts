import { z } from "zod";
import { safeText, shortCode, type RestConfig } from "./report-review";

// Reading and deciding riders' suggestions from your own computer (npm run suggestions).

export type SuggestionStatus = "pending" | "approved" | "rejected";

const Text = z.string().max(400).nullable();
const RecordSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  kind: z.enum(["stop", "ride"]),
  place: Text,
  from_place: Text,
  to_place: Text,
  vehicle: Text,
  fare_naira: z.number().int().nullable(),
  note: Text,
  time_band: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
});
export type SuggestionRecord = z.infer<typeof RecordSchema>;

// Keeps the rows that look right and counts the rest, so one odd row never hides the others.
export function parseSuggestionRecords(json: unknown): {
  records: SuggestionRecord[];
  skipped: number;
} {
  if (!Array.isArray(json)) return { records: [], skipped: 0 };
  const records: SuggestionRecord[] = [];
  let skipped = 0;
  for (const row of json) {
    const parsed = RecordSchema.safeParse(row);
    if (parsed.success) records.push(parsed.data);
    else skipped += 1;
  }
  return { records, skipped };
}

const headersFor = (config: RestConfig, extra: Record<string, string> = {}) => ({
  apikey: config.secretKey,
  ...extra,
});

// Gets suggestions with one status, oldest first. Returns nothing if the request fails.
export async function fetchSuggestions(
  config: RestConfig,
  status: SuggestionStatus,
  fetchImpl: typeof fetch = fetch,
): Promise<{ records: SuggestionRecord[]; skipped: number } | null> {
  try {
    const response = await fetchImpl(
      `${config.url}/rest/v1/ride_suggestions?select=*&status=eq.${status}&order=created_at.asc&limit=200`,
      { headers: headersFor(config), signal: AbortSignal.timeout(10_000), cache: "no-store" },
    );
    if (!response.ok) return null;
    return parseSuggestionRecords(await response.json());
  } catch {
    return null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Marks suggestions approved (added to the data) or rejected. Only full ids are accepted.
export async function setSuggestionStatus(
  config: RestConfig,
  ids: readonly string[],
  status: "approved" | "rejected",
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (ids.length === 0 || ids.length > 50 || !ids.every((id) => UUID.test(id))) return false;
  try {
    const response = await fetchImpl(
      `${config.url}/rest/v1/ride_suggestions?id=in.(${ids.join(",")})&status=eq.pending`,
      {
        method: "PATCH",
        headers: headersFor(config, { "Content-Type": "application/json", Prefer: "return=minimal" }),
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

// One line per suggestion. Everything a rider typed goes through safeText before it is printed.
export function formatSuggestions(records: readonly SuggestionRecord[]): string[] {
  if (records.length === 0) return ["No suggestions are waiting."];
  const lines = [`${records.length} suggestion(s) waiting:`, ""];
  for (const r of records) {
    const date = r.created_at.slice(0, 10);
    const what =
      r.kind === "stop"
        ? `STOP  ${safeText(r.place ?? "")}`
        : `RIDE  ${safeText(r.from_place ?? "", 40)} -> ${safeText(r.to_place ?? "", 40)}` +
          (r.vehicle ? ` by ${safeText(r.vehicle, 10)}` : "") +
          (r.fare_naira ? `, paid \u20A6${r.fare_naira.toLocaleString("en-US")}` : "");
    lines.push(`${shortCode(r.id)}  ${date}  ${what}`);
    if (r.note) lines.push(`          note: ${safeText(r.note, 200)}`);
  }
  lines.push("", "Add the good ones to the data, then: npm run suggestions -- approve CODE...");
  return lines;
}
