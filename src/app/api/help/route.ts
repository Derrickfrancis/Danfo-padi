import Anthropic from "@anthropic-ai/sdk";
import { getNetwork } from "@/lib/data";
import {
  buildSystemPrompt,
  languageInstruction,
  parseHelpRequest,
} from "@/lib/help-chat";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { helpAssistantOn } from "@/lib/server-config";
import { translator } from "@/lib/messages";

// Long enough for a slow answer; Vercel stops the function after this many seconds.
export const maxDuration = 60;

// A full conversation at its limits (20 messages) fits well within this.
const MAX_BODY_BYTES = 64 * 1024;

// Each question costs money, so one person gets a fair number per ten minutes. Like the report
// limit, this is per server and in memory: it slows one person down, it is not a hard cap.
const helpLimiter = createRateLimiter({ limit: 15, windowMs: 10 * 60_000 });

// A short answer is the goal (the instructions ask for one); this is a ceiling on cost per answer.
const MAX_ANSWER_TOKENS = 4096;

const SAFE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

type FailureCode = "off" | "busy" | "invalid" | "failed";

function fail(status: number, code: FailureCode) {
  return Response.json(
    { ok: false, code },
    { status, headers: SAFE_HEADERS },
  );
}

let client: Anthropic | null = null;
let systemPrompt: string | null = null;

export async function POST(request: Request) {
  if (!helpAssistantOn) return fail(503, "off");
  if (!helpLimiter.check(getClientKey(request.headers)).allowed)
    return fail(429, "busy");

  // Only JSON is accepted, which stops other websites posting on a visitor's behalf.
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json")) return fail(415, "invalid");
  const text = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (text === null) return fail(413, "invalid");
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, "invalid");
  }
  const parsed = parseHelpRequest(body);
  if (parsed.kind === "invalid") return fail(400, "invalid");

  client ??= new Anthropic(); // reads ANTHROPIC_API_KEY
  systemPrompt ??= buildSystemPrompt(await getNetwork());

  const stream = client.beta.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: MAX_ANSWER_TOKENS,
    // Chat answers need little deliberation; low effort keeps them quick.
    output_config: { effort: "low" },
    // If the model declines a question, the API retries it on a suitable model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [
      // The standing instructions and network facts are the same every time, so they are cached.
      { type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } },
      { type: "text", text: languageInstruction(parsed.lang) },
    ],
    messages: parsed.messages,
  });
  request.signal.addEventListener("abort", () => stream.abort());

  // Wait for the first event, so a bad key or an outage gets a proper error status instead of
  // an empty answer.
  const events = stream[Symbol.asyncIterator]();
  let first: IteratorResult<unknown>;
  try {
    first = await events.next();
  } catch (error) {
    logFailure(error);
    return fail(error instanceof Anthropic.RateLimitError ? 429 : 502, error instanceof Anthropic.RateLimitError ? "busy" : "failed");
  }

  const encoder = new TextEncoder();
  const t = translator(parsed.lang);
  let sentText = false;
  const textOf = (event: unknown): string | null => {
    const e = event as { type?: string; delta?: { type?: string; text?: string } };
    return e.type === "content_block_delta" && e.delta?.type === "text_delta"
      ? (e.delta.text ?? null)
      : null;
  };

  // Only the answer's words are sent to the browser: never thinking, usage or other details.
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (!first.done) {
          const piece = textOf(first.value);
          if (piece) {
            sentText = true;
            controller.enqueue(encoder.encode(piece));
          }
          for (;;) {
            const next = await events.next();
            if (next.done) break;
            const chunk = textOf(next.value);
            if (chunk) {
              sentText = true;
              controller.enqueue(encoder.encode(chunk));
            }
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !sentText)
          controller.enqueue(encoder.encode(t("help.refused")));
      } catch (error) {
        if (!request.signal.aborted) {
          logFailure(error);
          controller.enqueue(
            encoder.encode((sentText ? "\n\n" : "") + t("help.failed")),
          );
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body$, {
    headers: { ...SAFE_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });
}

// Logs only the kind of failure and its status number: never the conversation or any key.
function logFailure(error: unknown) {
  if (error instanceof Anthropic.APIError)
    console.error("Help assistant request failed. Status:", error.status);
  else console.error("Help assistant request failed:", (error as Error)?.name);
}
