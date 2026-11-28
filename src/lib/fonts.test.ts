import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("fonts", () => {
  it("are kept inside the project: nothing imports next/font/google, which fetches from Google when the app builds", () => {
    const sourceDir = join(process.cwd(), "src");
    const files = readdirSync(sourceDir, {
      recursive: true,
      encoding: "utf8",
    }).filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".test.ts"));
    const offenders = files.filter((file) =>
      readFileSync(join(sourceDir, file), "utf8").includes("next/font/google"),
    );
    expect(offenders).toEqual([]);
  });
});
