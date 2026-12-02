import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

// The only two files that may mention the secret key by name.
const ALLOWED = new Set(["lib/server-env.ts", "lib/server-config.ts"]);

const sourceDir = join(process.cwd(), "src");
const sourceFiles = readdirSync(sourceDir, {
  recursive: true,
  encoding: "utf8",
})
  .map((file) => file.split(sep).join("/"))
  .filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".test.ts"));
const read = (file: string) => readFileSync(join(sourceDir, file), "utf8");

describe("the database secret key", () => {
  it("is named in only the two server-only files", () => {
    const offenders = sourceFiles.filter(
      (file) =>
        !ALLOWED.has(file) && read(file).includes("SUPABASE_SECRET_KEY"),
    );
    expect(offenders).toEqual([]);
  });

  it("is never imported by a screen that runs on the phone", () => {
    const offenders = sourceFiles.filter((file) => {
      const text = read(file);
      return (
        /["']use client["']/.test(text) && /server-config|server-env/.test(text)
      );
    });
    expect(offenders).toEqual([]);
  });

  it("is never given a NEXT_PUBLIC_ name, which would send it to every visitor", () => {
    const example = join(process.cwd(), ".env.example");
    const lines = existsSync(example)
      ? readFileSync(example, "utf8").split(/\r?\n/)
      : [];
    const risky = lines.filter((line) =>
      /^\s*NEXT_PUBLIC_\w*SECRET/i.test(line),
    );
    expect(risky).toEqual([]);
    expect(
      sourceFiles.filter((file) => /NEXT_PUBLIC_\w*SECRET/i.test(read(file))),
    ).toEqual([]);
  });
});
