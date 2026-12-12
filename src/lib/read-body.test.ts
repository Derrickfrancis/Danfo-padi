import { describe, expect, it } from "vitest";
import { readBodyWithLimit } from "./read-body";

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/reports", {
    method: "POST",
    body,
    headers,
  });

describe("readBodyWithLimit", () => {
  it("reads a message that is short enough", async () => {
    expect(await readBodyWithLimit(post('{"a":1}'), 2048)).toBe('{"a":1}');
    expect(await readBodyWithLimit(post("Ìṣọ̀lọ́ ₦300"), 2048)).toBe(
      "Ìṣọ̀lọ́ ₦300",
    );
  });

  it("gives up on a message that is too long, however it is announced", async () => {
    expect(await readBodyWithLimit(post("x".repeat(3000)), 2048)).toBeNull();
    // A message that claims to be huge is refused without reading it at all.
    expect(
      await readBodyWithLimit(
        post("tiny", { "content-length": "999999" }),
        2048,
      ),
    ).toBeNull();
  });

  it("treats a request with no body as empty text", async () => {
    expect(
      await readBodyWithLimit(
        new Request("http://localhost/x", { method: "POST" }),
        2048,
      ),
    ).toBe("");
  });
});
