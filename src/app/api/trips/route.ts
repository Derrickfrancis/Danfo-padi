import { getNetwork } from "@/lib/data";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { voterHashes } from "@/lib/rider-hash";
import { serverEnv } from "@/lib/server-config";
import { insertVoterRow } from "@/lib/supabase-rest";
import { handleTrip, type TripRow } from "@/lib/trip-report";

// A shared trip is at most 60 stop names with minutes. Anything bigger than this is not one.
const MAX_BODY_BYTES = 8192;

// Nobody finishes more than a few trips in ten minutes. Kept in memory per server.
const tripLimiter = createRateLimiter({ limit: 4, windowMs: 10 * 60_000 });

const SAFE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function respond(status: number, message: string) {
  return Response.json(
    { ok: status < 300, message },
    { status, headers: SAFE_HEADERS },
  );
}

// Saves a trip a rider chose to share (src/lib/trip-trace.ts says what is in it).
export async function POST(request: Request) {
  const clientKey = getClientKey(request.headers);
  const allowed = tripLimiter.check(clientKey).allowed;

  // Only JSON, so another site cannot post trips on a visitor's behalf.
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json"))
    return respond(415, "Send the trip as JSON.");

  const text = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (text === null) return respond(413, "That trip is too large.");

  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null; // the handler will refuse it
  }

  const { supabaseUrl, supabaseSecretKey } = serverEnv;
  const insert =
    supabaseUrl !== null && supabaseSecretKey !== null
      ? async (row: TripRow) => {
          const result = await insertVoterRow(
            { url: supabaseUrl, secretKey: supabaseSecretKey },
            "trip_traces",
            row,
          );
          // Only the status number is logged. Never what was sent or any key.
          if (!result.ok)
            console.error("A trip could not be saved. Status:", result.status);
          return result.ok;
        }
      : null;

  const network = await getNetwork();
  const outcome = await handleTrip({
    body,
    allowed,
    knownStops: new Set(network.stops.map((stop) => stop.id)),
    insert,
    hashes: (riderCode) => voterHashes(supabaseSecretKey, riderCode, clientKey),
  });
  return Response.json(outcome.body, {
    status: outcome.status,
    headers: SAFE_HEADERS,
  });
}
