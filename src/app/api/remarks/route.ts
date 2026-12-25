import { getNetwork } from "@/lib/data";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { voterHashes } from "@/lib/rider-hash";
import { serverEnv } from "@/lib/server-config";
import { insertVoterRow } from "@/lib/supabase-rest";
import { handleRemark, type RemarkRow } from "@/lib/trip-remark";

// A remark is a rating, at most 280 letters and two stop names. Anything bigger is not one.
const MAX_BODY_BYTES = 4096;

// Nobody finishes more than a few trips in ten minutes. Kept in memory per server.
const remarkLimiter = createRateLimiter({ limit: 4, windowMs: 10 * 60_000 });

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

// Saves a remark a rider left at the end of a trip (src/lib/trip-remark.ts says what is in it).
export async function POST(request: Request) {
  const clientKey = getClientKey(request.headers);
  const allowed = remarkLimiter.check(clientKey).allowed;

  // Only JSON, so another site cannot post remarks on a visitor's behalf.
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json"))
    return respond(415, "Send the remark as JSON.");

  const text = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (text === null) return respond(413, "That remark is too large.");

  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null; // the handler will refuse it
  }

  const { supabaseUrl, supabaseSecretKey } = serverEnv;
  const insert =
    supabaseUrl !== null && supabaseSecretKey !== null
      ? async (row: RemarkRow) => {
          const result = await insertVoterRow(
            { url: supabaseUrl, secretKey: supabaseSecretKey },
            "trip_remarks",
            row,
          );
          // Only the status number is logged. Never what was sent or any key.
          if (!result.ok)
            console.error("A remark could not be saved. Status:", result.status);
          return result.ok;
        }
      : null;

  const network = await getNetwork();
  const outcome = await handleRemark({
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
