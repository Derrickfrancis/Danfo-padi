import { describe, expect, it } from "vitest";
import nextConfig, {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  MAP_PAGES,
} from "../../next.config";
// Reads a policy back into its parts: { "script-src": ["'self'", "'unsafe-inline'"], ... }
function directivesOf(policy: string): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const part of policy.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) result[name] = sources;
  }
  return result;
}

function headerValue(
  isDevelopment: boolean,
  key: string,
  maps: "none" | "osm" | "google" = "none",
): string | undefined {
  return buildSecurityHeaders(isDevelopment, maps).find(
    (header) => header.key === key,
  )?.value;
}

describe("the Content-Security-Policy", () => {
  const production = directivesOf(buildContentSecurityPolicy(false));

  it("shuts off the things we never use", () => {
    expect(production["default-src"]).toEqual(["'self'"]);
    expect(production["object-src"]).toEqual(["'none'"]);
    expect(production["base-uri"]).toEqual(["'self'"]);
    expect(production["form-action"]).toEqual(["'self'"]);
    expect(production["frame-ancestors"]).toEqual(["'none'"]);
  });

  it("allows only our own site, with no other website listed anywhere", () => {
    // If you add a map or analytics service later, this list is where it must be added on
    // purpose, and this test is what makes you notice.
    const allowed = new Set([
      "'self'",
      "'none'",
      "'unsafe-inline'",
      "blob:",
      "data:",
    ]);
    for (const [name, sources] of Object.entries(production)) {
      for (const source of sources) {
        expect(allowed.has(source), `${name} allows ${source}`).toBe(true);
      }
    }
  });

  it("allows live-reload tools only while developing", () => {
    expect(production["script-src"]).not.toContain("'unsafe-eval'");
    expect(production["connect-src"]).toEqual(["'self'"]);

    const development = directivesOf(buildContentSecurityPolicy(true));
    expect(development["script-src"]).toContain("'unsafe-eval'");
    expect(development["connect-src"]).toContain("ws:");
  });
});

describe("the other security headers", () => {
  it("asks for https-only in production and never while developing", () => {
    expect(headerValue(false, "Strict-Transport-Security")).toBe(
      "max-age=31536000",
    );
    expect(headerValue(true, "Strict-Transport-Security")).toBeUndefined();
  });

  it("gives each header one clean line, and none twice", () => {
    for (const isDevelopment of [false, true]) {
      for (const maps of [
        "none",
        "osm",
        "google",
        "googleWithOsmFallback",
      ] as const) {
        const headers = buildSecurityHeaders(isDevelopment, maps);
        const keys = headers.map((header) => header.key);
        expect(new Set(keys).size).toBe(keys.length);
        for (const header of headers) {
          expect(header.value.length).toBeGreaterThan(0);
          expect(header.value).not.toMatch(/[\r\n]/);
        }
      }
    }
  });

  it("keeps the location and other powers tightly limited", () => {
    const permissions = headerValue(false, "Permissions-Policy") ?? "";
    expect(permissions).toContain("geolocation=(self)");
    expect(permissions).toContain("camera=()");
    expect(permissions).toContain("microphone=()");
    // Addresses hold coordinates, so they must never reach another website.
    expect(headerValue(false, "Referrer-Policy")).toBe("same-origin");
    expect(headerValue(false, "X-Content-Type-Options")).toBe("nosniff");
    expect(headerValue(false, "X-Frame-Options")).toBe("DENY");
  });
});

describe("the policy for pages that show a Google map", () => {
  const plain = directivesOf(buildContentSecurityPolicy(false));
  const withGoogle = directivesOf(buildContentSecurityPolicy(false, "google"));

  it("adds only named Google hosts, over https, with no wildcards", () => {
    const googleHosts = new Set([
      "https://maps.googleapis.com",
      "https://maps.gstatic.com",
      "https://mapsresources-pa.googleapis.com",
      "https://khms0.googleapis.com",
      "https://khms1.googleapis.com",
      "https://khms2.googleapis.com",
      "https://khms3.googleapis.com",
      "https://fonts.googleapis.com",
      "https://fonts.gstatic.com",
      "https://places.googleapis.com",
    ]);
    const ours = new Set([
      "'self'",
      "'none'",
      "'unsafe-inline'",
      "blob:",
      "data:",
    ]);
    for (const [name, sources] of Object.entries(withGoogle)) {
      for (const source of sources) {
        expect(
          ours.has(source) || googleHosts.has(source),
          `${name} allows ${source}`,
        ).toBe(true);
      }
    }
  });

  it("keeps everything else as strict as the other pages", () => {
    for (const name of [
      "default-src",
      "object-src",
      "base-uri",
      "form-action",
      "frame-ancestors",
    ]) {
      expect(withGoogle[name]).toEqual(plain[name]);
    }
    expect(withGoogle["script-src"]).toEqual([
      "'self'",
      "'unsafe-inline'",
      "https://maps.googleapis.com",
    ]);
    expect(withGoogle["script-src"]).not.toContain("'unsafe-eval'");
  });
});

describe("the policy for pages that show an OpenStreetMap map", () => {
  const plain = directivesOf(buildContentSecurityPolicy(false));
  const withOsm = directivesOf(buildContentSecurityPolicy(false, "osm"));

  it("adds one host only: the OpenStreetMap map pictures", () => {
    const ours = new Set([
      "'self'",
      "'none'",
      "'unsafe-inline'",
      "blob:",
      "data:",
    ]);
    for (const [name, sources] of Object.entries(withOsm)) {
      for (const source of sources) {
        expect(
          ours.has(source) || source === "https://tile.openstreetmap.org",
          `${name} allows ${source}`,
        ).toBe(true);
      }
    }
    expect(withOsm["img-src"]).toContain("https://tile.openstreetmap.org");
  });

  describe("the policy for Google maps with the home-page OSM fallback", () => {
    const withFallback = directivesOf(
      buildContentSecurityPolicy(false, "googleWithOsmFallback"),
    );
    const google = directivesOf(buildContentSecurityPolicy(false, "google"));

    it("adds only the OpenStreetMap tile host to image sources", () => {
      expect(withFallback["img-src"]).toEqual([
        ...google["img-src"],
        "https://tile.openstreetmap.org",
      ]);
      for (const name of Object.keys(google)) {
        if (name === "img-src") continue;
        expect(withFallback[name]).toEqual(google[name]);
      }
    });
  });

  it("changes nothing except where pictures may come from", () => {
    for (const name of Object.keys(plain)) {
      if (name === "img-src") continue;
      expect(withOsm[name]).toEqual(plain[name]);
    }
  });
});

describe("the policy for map pages in general", () => {
  it("loosens the referrer rule only as far as the map needs, and only on map pages", () => {
    expect(headerValue(false, "Referrer-Policy")).toBe("same-origin");
    // Both Google and OpenStreetMap need to see which site is asking.
    expect(headerValue(false, "Referrer-Policy", "google")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headerValue(false, "Referrer-Policy", "osm")).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  it("never mentions a map service on the pages that have no map, or the other service's hosts", () => {
    for (const isDevelopment of [false, true]) {
      expect(buildContentSecurityPolicy(isDevelopment)).not.toMatch(
        /google|gstatic|openstreetmap/,
      );
      expect(buildContentSecurityPolicy(isDevelopment, "osm")).not.toMatch(
        /google|gstatic/,
      );
      expect(buildContentSecurityPolicy(isDevelopment, "google")).not.toMatch(
        /openstreetmap/,
      );
      expect(
        buildContentSecurityPolicy(isDevelopment, "googleWithOsmFallback"),
      ).toContain("https://tile.openstreetmap.org");
    }
  });
});

describe("the site settings", () => {
  it("apply the strict headers to every page, the map headers to map pages, and hide the framework name", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    // Trip, navigation, and home maps use Google; all other pages keep the strict policy.
    expect(MAP_PAGES).toEqual(["/trip", "/navigation", "/home"]);
    expect(await nextConfig.headers?.()).toEqual([
      { source: "/:path*", headers: buildSecurityHeaders(false) },
      ...MAP_PAGES.map((source) => ({
        source,
        headers: buildSecurityHeaders(false, "googleWithOsmFallback"),
      })),
    ]);
  });
});
