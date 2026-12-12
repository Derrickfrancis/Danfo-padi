import { describe, expect, it } from "vitest";
import { insertRow } from "./supabase-rest";

const config = {
  url: "https://abcdefghijklmnop.supabase.co",
  secretKey: `sb_secret_${"x".repeat(30)}`,
};

// A pretend web connection that records the request and gives back a chosen answer.
function makeFetch(answer: { status: number } | "throw") {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (answer === "throw") throw new Error("network down");
    return {
      ok: answer.status >= 200 && answer.status < 300,
      status: answer.status,
    } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe("insertRow", () => {
  it("sends the row to the right table, with the secret key in the one header it belongs in", async () => {
    const fake = makeFetch({ status: 201 });
    const result = await insertRow(config, "fare_reports", { a: 1 }, fake.impl);

    expect(result).toEqual({ ok: true, status: 201 });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].url).toBe(
      "https://abcdefghijklmnop.supabase.co/rest/v1/fare_reports",
    );
    const init = fake.calls[0].init;
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"a":1}');
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe(config.secretKey);
    expect(headers.Authorization).toBeUndefined();
    expect(headers.Prefer).toBe("return=minimal");
  });

  it("says no when the database refuses, and never throws when the connection fails", async () => {
    expect(
      (
        await insertRow(
          config,
          "fare_reports",
          {},
          makeFetch({ status: 401 }).impl,
        )
      ).ok,
    ).toBe(false);
    expect(
      (
        await insertRow(
          config,
          "fare_reports",
          {},
          makeFetch({ status: 500 }).impl,
        )
      ).ok,
    ).toBe(false);
    expect(
      await insertRow(config, "fare_reports", {}, makeFetch("throw").impl),
    ).toEqual({ ok: false, status: null });
  });

  it("refuses a table name that could change the address, without contacting anything", async () => {
    const fake = makeFetch({ status: 201 });
    for (const table of [
      "../auth/users",
      "fare_reports?select=*",
      "FARE",
      "a b",
      "",
    ]) {
      expect((await insertRow(config, table, {}, fake.impl)).ok).toBe(false);
    }
    expect(fake.calls).toHaveLength(0);
  });
});
