import { describe, expect, it } from "vitest";
import {
  ALLOW_SEARCH_ENGINES,
  buildRobots,
  buildRobotsMeta,
  buildSitemap,
  siteUrl,
} from "./site";

const BASE = "https://example.vercel.app";

describe("search engine settings", () => {
  it("blocks every search engine from every page while the app is a private preview", () => {
    expect(buildRobots(false, BASE)).toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
  });

  it("lets search engines in once the app is made public", () => {
    expect(buildRobots(true, BASE)).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: "https://example.vercel.app/sitemap.xml",
    });
  });

  it("adds a do-not-list note to the pages only while private", () => {
    expect(buildRobotsMeta(false)).toEqual({ index: false, follow: false });
    expect(buildRobotsMeta(true)).toBeUndefined();
  });

  it("lists only the public pages, and none while private", () => {
    expect(buildSitemap(false, BASE)).toEqual([]);
    expect(buildSitemap(true, BASE).map((page) => page.url)).toEqual([
      "https://example.vercel.app",
      "https://example.vercel.app/home",
      "https://example.vercel.app/privacy",
    ]);
  });

  it("is switched on since launch", () => {
    // To hide the app again, change ALLOW_SEARCH_ENGINES and this line together, on purpose.
    expect(ALLOW_SEARCH_ENGINES).toBe(true);
  });
});

describe("siteUrl", () => {
  it("uses your own domain first, then Vercel's address, then this computer", () => {
    expect(
      siteUrl({
        NEXT_PUBLIC_SITE_URL: "https://danfopadi.ng/",
        VERCEL_PROJECT_PRODUCTION_URL: "danfo-padi.vercel.app",
      }),
    ).toBe("https://danfopadi.ng");
    expect(
      siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "danfo-padi.vercel.app" }),
    ).toBe("https://danfo-padi.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });

  it("ignores anything that is not a plain web address", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "javascript:alert(1)" })).toBe(
      "http://localhost:3000",
    );
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://danfopadi.ng" })).toBe(
      "http://localhost:3000",
    );
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "a.com/evil path" })).toBe(
      "http://localhost:3000",
    );
  });
});
