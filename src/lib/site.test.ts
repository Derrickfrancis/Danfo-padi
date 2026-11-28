import { describe, expect, it } from "vitest";
import { ALLOW_SEARCH_ENGINES, buildRobots, buildRobotsMeta } from "./site";

describe("search engine settings", () => {
  it("blocks every search engine from every page while the app is a private preview", () => {
    expect(buildRobots(false)).toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
  });

  it("lets search engines in once the app is made public", () => {
    expect(buildRobots(true)).toEqual({
      rules: { userAgent: "*", allow: "/" },
    });
  });

  it("adds a do-not-list note to the pages only while private", () => {
    expect(buildRobotsMeta(false)).toEqual({ index: false, follow: false });
    expect(buildRobotsMeta(true)).toBeUndefined();
  });

  it("is switched off right now", () => {
    // On launch day, change ALLOW_SEARCH_ENGINES and this line together, on purpose.
    expect(ALLOW_SEARCH_ENGINES).toBe(false);
  });
});
