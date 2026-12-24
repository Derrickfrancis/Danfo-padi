import { describe, expect, it } from "vitest";
import {
  createGeminiParser,
  geminiRequestBody,
  geminiStreamUrl,
} from "./gemini";

const data = (chunk: unknown) => `data: ${JSON.stringify(chunk)}\r\n\r\n`;
const say = (text: string, extra: object = {}) => ({
  candidates: [{ content: { parts: [{ text }] }, ...extra }],
});

describe("geminiRequestBody", () => {
  it("renames the assistant and puts instructions apart", () => {
    const body = geminiRequestBody(
      ["rules", "language"],
      [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello" },
        { role: "user", content: "Fare?" },
      ],
      100,
    );
    expect(body.systemInstruction.parts).toEqual([
      { text: "rules" },
      { text: "language" },
    ]);
    expect(body.contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    expect(body.generationConfig.maxOutputTokens).toBe(100);
  });

  it("builds the streaming address", () => {
    expect(geminiStreamUrl("gemini-a")).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-a:streamGenerateContent?alt=sse",
    );
  });
});

describe("createGeminiParser", () => {
  it("reads text, even when a line arrives in pieces", () => {
    const parser = createGeminiParser();
    const whole = data(say("Take the ")) + data(say("Oshodi bus."));
    const cut = 20;
    const events = [
      ...parser.push(whole.slice(0, cut)),
      ...parser.push(whole.slice(cut)),
      ...parser.end(),
    ];
    expect(events.map((e) => e.text).join("")).toBe("Take the Oshodi bus.");
  });

  it("skips thinking and broken lines", () => {
    const parser = createGeminiParser();
    const events = parser.push(
      data({
        candidates: [
          {
            content: {
              parts: [{ text: "hmm", thought: true }, { text: "Yes" }],
            },
          },
        ],
      }) + "data: {not json\n\n",
    );
    expect(events).toEqual([{ text: "Yes" }]);
  });

  it("reports a refusal", () => {
    expect(
      createGeminiParser().push(
        data({ promptFeedback: { blockReason: "SAFETY" } }),
      ),
    ).toEqual([{ refused: true }]);
    expect(
      createGeminiParser().push(
        data(say("", { finishReason: "PROHIBITED_CONTENT" })),
      ),
    ).toEqual([{ refused: true }]);
    expect(
      createGeminiParser().push(data(say("Done", { finishReason: "STOP" }))),
    ).toEqual([{ text: "Done" }]);
  });
});
