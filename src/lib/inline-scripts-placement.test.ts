import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

const sourceDir = join(process.cwd(), "src");
const files = readdirSync(sourceDir, { recursive: true, encoding: "utf8" })
  .map((file) => file.split(sep).join("/"))
  .filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".test.ts"));

describe("raw HTML", () => {
  it("is only ever used for the theme script in the page layout, whose text is fixed in our own code", () => {
    const users = files.filter((file) =>
      readFileSync(join(sourceDir, file), "utf8").includes(
        "dangerouslySetInnerHTML",
      ),
    );
    expect(users).toEqual(["app/layout.tsx"]);
  });
});
