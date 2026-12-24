import Anthropic from "@anthropic-ai/sdk";
import { getNetwork } from "@/lib/data";
import {
  createGeminiParser,
  geminiRequestBody,
  geminiStreamUrl,
} from "@/lib/gemini";
import {
  buildSystemPrompt,
  languageInstruction,
  parseHelpRequest,
  type HelpMessage,
} from "@/lib/help-chat";
import type { LangCode } from "@/lib/i18n";
import { createRateLimiter, getClientKey } from "@/lib/rate-limit";
import { readBodyWithLimit } from "@/lib/read-body";
import { helpProvider } from "@/lib/server-config";
import { translator } from "@/lib/messages";

// Long enough for a slow answer; Vercel stops the function after this many seconds.
export const maxDuration = 60;

// A full conversation at its limits (20 messages) fits well within this.
const MAX_BODY_BYTES = 64 * 1024;

// Each question uses up the AI allowance, so one person gets a fair number per ten minutes. Like the
// report limit, this is per server and in memory: it slows one person down, it is not a hard cap.
const helpLimiter = createRateLimiter({ limit: 15, windowMs: 10 * 60_000 });

// A short answer is the goal (the instructions ask for one); this is a ceiling on cost per answer.
const MAX_ANSWER_TOKENS = 4096;

const SAFE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

type FailureCode = "off" | "busy" | "invalid" | "failed";

function fail(status: number, code: FailureCode) {
  return Response.json({ ok: false, code }, { status, headers: SAFE_HEADERS });
}

// What every provider gives back: pieces of the answer, and a note if it declined to answer.
type AnswerEvent = { text?: string; refused?: true };

type AnswerInput = {
  systemPrompt: string;
  lang: LangCode;
  messages: HelpMessage[];
  signal: AbortSignal;
};

// A provider's error that carries the HTTP status it answered with.
class ProviderError extends Error {
  constructor(readonly status: number) {
    super(`Provider answered ${status}`);
  }
}

let anthropic: Anthropic | null = null;

async function* answerWithClaude(
  model: string,
  input: AnswerInput,
): AsyncGenerator<AnswerEvent> {
  anthropic ??= new Anthropic(); // reads ANTHROPIC_API_KEY
  const stream = anthropic.beta.messages.stream({
    model,
    max_tokens: MAX_ANSWER_TOKENS,
    // Chat answers need little deliberation; low effort keeps them quick.
    output_config: { effort: "low" },
    // If the model declines a question, the API retries it on a suitable model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [
      // The standing instructions and network facts are the same every time, so they are cached.
      {
        type: "text",
        text: input.systemPrompt,
        cache_control: { type: "ephemeral" },
      },
      { type: "text", text: languageInstruction(input.lang) },
    ],
    messages: input.messages,
  });
  input.signal.addEventListener("abort", () => stream.abort());
  try {
    for await (const event of stream) {
      const e = event as {
        type?: string;
        delta?: { type?: string; text?: string };
      };
      if (
        e.type === "content_block_delta" &&
        e.delta?.type === "text_delta" &&
        e.delta.text
      )
        yield { text: e.delta.text };
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") yield { refused: true };
  } catch (error) {
    if (error instanceof Anthropic.APIError && error.status)
      throw new ProviderError(error.status);
    throw error;
  }
}

async function* answerWithGemini(
  model: string,
  input: AnswerInput,
): AsyncGenerator<AnswerEvent> {
  const response = await fetch(geminiStreamUrl(model), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY?.trim() ?? "",
    },
    body: JSON.stringify(
      geminiRequestBody(
        [input.systemPrompt, languageInstruction(input.lang)],
        input.messages,
        MAX_ANSWER_TOKENS,
      ),
    ),
    signal: input.signal,
  });
  if (!response.ok || !response.body) throw new ProviderError(response.status);

  const parser = createGeminiParser();
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    yield* parser.push(value);
  }
  yield* parser.end();
}

let systemPrompt: string | null = null;

export async function POST(request: Request) {
  const provider = helpProvider;
  if (!provider) return fail(503, "off");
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

  systemPrompt ??= buildSystemPrompt(await getNetwork());

  // Stops the AI request when the visitor leaves or the answer is cancelled.
  const stopper = new AbortController();
  request.signal.addEventListener("abort", () => stopper.abort());
  const input: AnswerInput = {
    systemPrompt,
    lang: parsed.lang,
    messages: parsed.messages,
    signal: stopper.signal,
  };
  const events =
    provider.name === "google"
      ? answerWithGemini(provider.model, input)
      : answerWithClaude(provider.model, input);

  // Wait for the first piece, so a bad key or an outage gets a proper error status instead of
  // an empty answer.
  let first: IteratorResult<AnswerEvent>;
  try {
    first = await events.next();
  } catch (error) {
    logFailure(error);
    const busy = error instanceof ProviderError && error.status === 429;
    return fail(busy ? 429 : 502, busy ? "busy" : "failed");
  }

  const encoder = new TextEncoder();
  const t = translator(parsed.lang);

  // Only the answer's words are sent to the browser: never thinking, usage or other details.
  const answer = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sentText = false;
      let refused = false;
      const send = (event: AnswerEvent) => {
        if (event.refused) refused = true;
        if (event.text) {
          sentText = true;
          controller.enqueue(encoder.encode(event.text));
        }
      };
      try {
        if (!first.done) {
          send(first.value);
          for (;;) {
            const next = await events.next();
            if (next.done) break;
            send(next.value);
          }
        }
        if (refused && !sentText)
          controller.enqueue(encoder.encode(t("help.refused")));
      } catch (error) {
        if (!stopper.signal.aborted) {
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
      stopper.abort();
    },
  });

  return new Response(answer, {
    headers: { ...SAFE_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });
}

// Logs only the kind of failure and its status number: never the conversation or any key.
function logFailure(error: unknown) {
  if (error instanceof ProviderError)
    console.error("Help assistant request failed. Status:", error.status);
  else console.error("Help assistant request failed:", (error as Error)?.name);
}
