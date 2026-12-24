import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { serverEnv } from "@/lib/server-config";
import { buildSuggestionRow, parseSuggestion } from "@/lib/suggestion";
import { voterHashes } from "@/lib/rider-hash";
import { insertVoterRow } from "@/lib/supabase-rest";

// A suggestion is a few short fields. Anything bigger than this is not one.
const MAX_BODY_BYTES = 4096;

// Someone might suggest a few things in a row, but not dozens. Per server and in memory, like the
// fare report limit: it slows one person down, it is not strong protection by itself.
const suggestionLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

const SAFE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function respond(status: number, message: string) {
  return Response.json({ ok: status < 300, message }, { status, headers: SAFE_HEADERS });
}

export async function POST(request: Request) {
  const clientKey = getClientKey(request.headers);
  if (!suggestionLimiter.check(clientKey).allowed)
    return respond(429, "Too many suggestions. Please wait a few minutes.");

  // Only JSON is accepted, which stops other websites posting on a visitor's behalf.
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json"))
    return respond(415, "Send the suggestion as JSON.");

  const { supabaseUrl, supabaseSecretKey } = serverEnv;
  if (supabaseUrl === null || supabaseSecretKey === null)
    return respond(503, "Suggestions are not switched on yet.");

  const text = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (text === null) return respond(413, "That suggestion is too large.");
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return respond(400, "That suggestion could not be read.");
  }

  const parsed = parseSuggestion(body);
  if (parsed.kind === "invalid") return respond(400, "That suggestion could not be read.");
  // A robot gets the same friendly answer as a person, and nothing is saved.
  if (parsed.kind === "bot") return respond(201, "Thank you. Your suggestion was received.");

  const result = await insertVoterRow(
    { url: supabaseUrl, secretKey: supabaseSecretKey },
    "ride_suggestions",
    buildSuggestionRow(
      parsed.suggestion,
      new Date(),
      voterHashes(supabaseSecretKey, parsed.suggestion.riderCode ?? null, clientKey),
    ),
  );
  // Only the status number is logged, never what was sent or any key.
  if (!result.ok) {
    console.error("A suggestion could not be saved. Status:", result.status);
    return respond(502, "We could not save your suggestion. Please try again later.");
  }
  return respond(201, "Thank you. Your suggestion was received.");
}
