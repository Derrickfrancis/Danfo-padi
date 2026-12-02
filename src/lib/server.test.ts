import { describe, expect, it } from "vitest";
import { readServerEnv } from "./server-env";

// Obviously fake values that have the right shape.
const url = "https://abcdefghijklmnop.supabase.co";
const secret = `sb_secret_${"x".repeat(30)}`;

describe("readServerEnv", () => {
  it("accepts a good address and a good secret key", () => {
    expect(
      readServerEnv({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret }),
    ).toEqual({
      supabaseUrl: url,
      supabaseSecretKey: secret,
      problems: [],
    });
  });

  it("needs nothing at all: with no settings the database is simply off", () => {
    const off = { supabaseUrl: null, supabaseSecretKey: null, problems: [] };
    expect(readServerEnv({})).toEqual(off);
    expect(
      readServerEnv({ SUPABASE_URL: "", SUPABASE_SECRET_KEY: "" }),
    ).toEqual(off);
  });

  it("says so when only one of the two is set, and keeps the database off", () => {
    for (const raw of [
      { SUPABASE_URL: url },
      { SUPABASE_SECRET_KEY: secret },
    ]) {
      const result = readServerEnv(raw);
      expect(result.supabaseUrl).toBeNull();
      expect(result.supabaseSecretKey).toBeNull();
      expect(result.problems).toHaveLength(1);
    }
  });

  it("refuses an address that is the wrong shape", () => {
    const wrong = [
      `"${url}"`, // quotation marks
      ` ${url}`, // a space in front
      `${url}\n`, // a line break
      `${url}/`, // a slash at the end
      `${url}/rest/v1`, // more than the address
      "http://abcdefghijklmnop.supabase.co", // not https
      "https://evil.example.com", // someone else's site
      "https://abcdefghijklmnop.supabase.co.evil.example.com",
    ];
    for (const value of wrong) {
      const result = readServerEnv({
        SUPABASE_URL: value,
        SUPABASE_SECRET_KEY: secret,
      });
      expect(result.supabaseUrl).toBeNull();
      expect(result.problems.length).toBeGreaterThan(0);
    }
  });

  it("refuses a secret key that was pasted wrongly", () => {
    const wrong = [
      `"${secret}"`,
      ` ${secret}`,
      `${secret}\n`,
      "sb_secret_short",
      "x".repeat(40),
      `${secret}!`,
    ];
    for (const value of wrong) {
      const result = readServerEnv({
        SUPABASE_URL: url,
        SUPABASE_SECRET_KEY: value,
      });
      expect(result.supabaseSecretKey).toBeNull();
      expect(result.problems.length).toBeGreaterThan(0);
    }
  });

  it("recognises the two common mix-ups and says what to do", () => {
    const publishable = readServerEnv({
      SUPABASE_URL: url,
      SUPABASE_SECRET_KEY: `sb_publishable_${"y".repeat(30)}`,
    });
    expect(publishable.supabaseSecretKey).toBeNull();
    expect(publishable.problems[0]).toContain("publishable");

    const legacy = readServerEnv({
      SUPABASE_URL: url,
      SUPABASE_SECRET_KEY: `eyJ${"z".repeat(60)}`,
    });
    expect(legacy.supabaseSecretKey).toBeNull();
    expect(legacy.problems[0]).toContain("old-style");
  });

  it("never repeats the values it was given", () => {
    const result = readServerEnv({
      SUPABASE_URL: "https://my-private-looking-value.example.com",
      SUPABASE_SECRET_KEY: "my-private-secret-value",
    });
    expect(JSON.stringify(result)).not.toMatch(/private|example|my-/);
  });
});
