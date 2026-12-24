import { describe, expect, it } from "vitest";
import {
  ANTHROPIC_MODEL,
  DEFAULT_GEMINI_MODEL,
  pickHelpProvider,
} from "./help-provider";

describe("pickHelpProvider", () => {
  it("is off with no keys", () => {
    expect(pickHelpProvider({})).toBeNull();
    expect(
      pickHelpProvider({ GEMINI_API_KEY: "  ", ANTHROPIC_API_KEY: "" }),
    ).toBeNull();
  });

  it("uses Google with only a Gemini key", () => {
    expect(pickHelpProvider({ GEMINI_API_KEY: "g" })).toEqual({
      name: "google",
      model: DEFAULT_GEMINI_MODEL,
    });
  });

  it("uses Anthropic with only an Anthropic key", () => {
    expect(pickHelpProvider({ ANTHROPIC_API_KEY: "a" })).toEqual({
      name: "anthropic",
      model: ANTHROPIC_MODEL,
    });
  });

  it("prefers Anthropic when both keys are set, unless told otherwise", () => {
    const both = { GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "a" };
    expect(pickHelpProvider(both)?.name).toBe("anthropic");
    expect(
      pickHelpProvider({ ...both, HELP_AI_PROVIDER: " Google " })?.name,
    ).toBe("google");
  });

  it("is off when the chosen provider has no key", () => {
    expect(
      pickHelpProvider({ GEMINI_API_KEY: "g", HELP_AI_PROVIDER: "anthropic" }),
    ).toBeNull();
  });

  it("takes a plain model name and ignores anything else", () => {
    expect(
      pickHelpProvider({
        GEMINI_API_KEY: "g",
        GEMINI_MODEL: "gemini-x.5-flash",
      })?.model,
    ).toBe("gemini-x.5-flash");
    expect(
      pickHelpProvider({ GEMINI_API_KEY: "g", GEMINI_MODEL: "../evil?key=1" })
        ?.model,
    ).toBe(DEFAULT_GEMINI_MODEL);
  });
});
