import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

const sourceDir = join(process.cwd(), "src");
const files = readdirSync(sourceDir, { recursive: true, encoding: "utf8" })
  .map((file) => file.split(sep).join("/"))
  .filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".test.ts"));
const read = (file: string) => readFileSync(join(sourceDir, file), "utf8");

describe("light and dark mode", () => {
  it("every screen uses the theme-aware colour names, so it follows the theme", () => {
    // "bg-white" would stay white in dark mode, and "text-primary" is too dark to read there.
    const offenders = files.filter((file) =>
      /\bbg-white\b|\btext-primary(?![\w-])|\bborder-primary(?![\w-])/.test(
        read(file),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
