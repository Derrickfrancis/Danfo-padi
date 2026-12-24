import type { HelpMessage } from "./help-chat";

// Talks to Google's Gemini API directly over HTTPS (no extra package). Docs:
// https://ai.google.dev/api/generate-content

export function geminiStreamUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
}

// Gemini calls the assistant "model" and takes the standing instructions separately.
export function geminiRequestBody(
  instructions: string[],
  messages: HelpMessage[],
  maxOutputTokens: number,
) {
  return {
    systemInstruction: { parts: instructions.map((text) => ({ text })) },
    contents: messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    generationConfig: { maxOutputTokens },
  };
}

export type GeminiEvent = { text?: string; refused?: true };

// Reasons Gemini gives when it stops because it won't answer.
const REFUSAL_REASONS = new Set([
  "SAFETY",
  "PROHIBITED_CONTENT",
  "BLOCKLIST",
  "SPII",
  "RECITATION",
]);

type GeminiChunk = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
};

function eventsOf(chunk: GeminiChunk): GeminiEvent[] {
  const events: GeminiEvent[] = [];
  const candidate = chunk.candidates?.[0];
  // Only the answer's words: never the model's thinking.
  const text = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  if (text) events.push({ text });
  if (
    chunk.promptFeedback?.blockReason ||
    (candidate?.finishReason && REFUSAL_REASONS.has(candidate.finishReason))
  )
    events.push({ refused: true });
  return events;
}

// Reads Gemini's server-sent events as they arrive in pieces. Each "data:" line holds one JSON
// chunk; a line cut off at the end of a piece waits for the next one.
export function createGeminiParser() {
  let pending = "";
  return {
    push(piece: string): GeminiEvent[] {
      pending += piece;
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() ?? "";
      const events: GeminiEvent[] = [];
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        try {
          events.push(
            ...eventsOf(JSON.parse(line.slice(5).trim()) as GeminiChunk),
          );
        } catch {
          // A line that isn't JSON is skipped rather than ending the answer.
        }
      }
      return events;
    },
    end(): GeminiEvent[] {
      return this.push("\n");
    },
  };
}
