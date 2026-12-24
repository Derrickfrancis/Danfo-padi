import { getNetwork } from "@/lib/data";
import type { FareReportRow } from "@/lib/fare-report";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { handleFareReport } from "@/lib/report-handler";
import { serverEnv } from "@/lib/server-config";
import { voterHashes } from "@/lib/rider-hash";
import { insertVoterRow } from "@/lib/supabase-rest";

// A report is a few short fields. Anything bigger than this is not one.
const MAX_BODY_BYTES = 2048;

// A person might report a few rides in a row, but not dozens. This limit is per server and kept in
// memory, so it slows one person down but is not strong protection by itself.
const reportLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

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

export async function POST(request: Request) {
  const clientKey = getClientKey(request.headers);
  const allowed = reportLimiter.check(clientKey).allowed;

  // Only JSON is accepted. A web page on another site cannot send that without our permission,
  // which stops other sites from posting reports on a visitor's behalf.
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json"))
    return respond(415, "Send the report as JSON.");

  const text = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (text === null) return respond(413, "That report is too large.");

  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null; // the handler will refuse it
  }

  // The database is only used when both settings are present and look right.
  const { supabaseUrl, supabaseSecretKey } = serverEnv;
  const insert =
    supabaseUrl !== null && supabaseSecretKey !== null
      ? async (row: FareReportRow) => {
          const result = await insertVoterRow(
            { url: supabaseUrl, secretKey: supabaseSecretKey },
            "fare_reports",
            row,
          );
          // Only the status number is logged, to help find problems. Never what was sent or any key.
          if (!result.ok)
            console.error(
              "A fare report could not be saved. Status:",
              result.status,
            );
          return result.ok;
        }
      : null;

  const network = await getNetwork();
  const outcome = await handleFareReport({
    body,
    allowed,
    now: new Date(),
    segments: network.segments,
    insert,
    // Scrambled with the server's own secret key, so the codes cannot be turned back.
    hashes: (riderCode) => voterHashes(supabaseSecretKey, riderCode, clientKey),
  });
  return Response.json(outcome.body, {
    status: outcome.status,
    headers: SAFE_HEADERS,
  });
}
