import { describe, expect, it } from "vitest";
import { parseEnvText } from "./env-file";

describe("parseEnvText", () => {
  it("reads NAME=value lines and ignores comments, blanks and anything else", () => {
    const text = [
      "# a comment",
      "",
      "SUPABASE_URL=https://abc.supabase.co",
      "  SUPABASE_SECRET_KEY=sb_secret_x  ",
      "not a setting",
      "lower=case",
      "EMPTY=",
      "A=b=c",
    ].join("\r\n");
    expect(parseEnvText(text)).toEqual({
      SUPABASE_URL: "https://abc.supabase.co",
      SUPABASE_SECRET_KEY: "sb_secret_x",
      EMPTY: "",
      A: "b=c",
    });
  });
});
