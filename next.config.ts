import type { NextConfig } from "next";

type HeaderEntry = { key: string; value: string };

/* ---------- Browser security headers ----------
   These tell the browser what our pages are allowed to do. They are set here, in the
   config, so they apply to every page and stay compatible with fast page loading.
   The functions are exported only so a test can check them. */
// (*.googleapis.com) would also let page code send data to places where anyone can host content.
// Google changes its list now and then: https://developers.google.com/maps/domains
const MAP_SOURCES = {
  none: { script: [], connect: [], img: [], style: [], font: [] },
  osm: {
    script: [],
    connect: [],
    img: ["https://tile.openstreetmap.org"],
    style: [],
    font: [],
  },
  google: {
    script: ["https://maps.googleapis.com"],
    connect: [
      "https://maps.googleapis.com",
      "https://mapsresources-pa.googleapis.com",
      "https://places.googleapis.com",
    ],
    img: [
      "https://maps.googleapis.com",
      "https://maps.gstatic.com",
      "https://mapsresources-pa.googleapis.com",
      "https://khms0.googleapis.com",
      "https://khms1.googleapis.com",
      "https://khms2.googleapis.com",
      "https://khms3.googleapis.com",
    ],
    style: ["https://fonts.googleapis.com"],
    font: ["https://fonts.gstatic.com"],
  },
  googleWithOsmFallback: {
    script: ["https://maps.googleapis.com"],
    connect: [
      "https://maps.googleapis.com",
      "https://mapsresources-pa.googleapis.com",
      "https://places.googleapis.com",
    ],
    img: [
      "https://maps.googleapis.com",
      "https://maps.gstatic.com",
      "https://mapsresources-pa.googleapis.com",
      "https://khms0.googleapis.com",
      "https://khms1.googleapis.com",
      "https://khms2.googleapis.com",
      "https://khms3.googleapis.com",
      "https://tile.openstreetmap.org",
    ],
    style: ["https://fonts.googleapis.com"],
    font: ["https://fonts.gstatic.com"],
  },
} as const;

// "none" for pages without a map, otherwise the map service the page uses.
export type MapSetting = keyof typeof MAP_SOURCES;

// The Content-Security-Policy: a list of where each kind of content may come from.
export function buildContentSecurityPolicy(
  isDevelopment: boolean,
  maps: MapSetting = "none",
): string {
  const allowed = MAP_SOURCES[maps];
  const list = (...sources: string[]) => sources.join(" ");
  const directives = [
    "default-src 'self'",
    // Next.js puts small inline scripts in every page, so inline scripts must be allowed.
    // The strictest alternative (a fresh secret for every single visit) cannot be combined
    // with the fast page loading this app relies on. Everything else below stays strict.
    `script-src ${list("'self'", "'unsafe-inline'", ...(isDevelopment ? ["'unsafe-eval'"] : []), ...allowed.script)}`,
    `style-src ${list("'self'", "'unsafe-inline'", ...allowed.style)}`,
    `img-src ${list("'self'", "blob:", "data:", ...allowed.img)}`,
    `font-src ${list("'self'", ...allowed.font)}`,
    // Only our own server may be talked to. (Development also needs its live-reload socket.)
    `connect-src ${list("'self'", ...(isDevelopment ? ["ws:", "wss:"] : []), ...allowed.connect)}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return directives.join("; ");
}

export function buildSecurityHeaders(
  isDevelopment: boolean,
  maps: MapSetting = "none",
): HeaderEntry[] {
  const headers: HeaderEntry[] = [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(isDevelopment, maps),
    },
    // Do not guess what a file is. Use what we say it is.
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Nobody may put our pages inside theirs. (Older browsers read this one.)
    { key: "X-Frame-Options", value: "DENY" },
    // Our addresses contain coordinates, so they are never sent to other websites. Map pages
    // must say which site is asking (Google checks a key's website restriction that way, and
    // OpenStreetMap refuses requests with no referrer), so they send other sites our site's
    // name only, never the full address.
    {
      key: "Referrer-Policy",
      value:
        maps === "none" ? "same-origin" : "strict-origin-when-cross-origin",
    },
    // Only our own pages may ask for the location. Nothing else is needed.
    {
      key: "Permissions-Policy",
      value: "geolocation=(self), camera=(), microphone=(), payment=(), usb=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  // "Always use https for this site." Browsers ignore it on plain http, so it is safe
  // to leave on in production, but it must only ship once the site really is https.
  if (!isDevelopment) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000",
    });
  }
  return headers;
}
const isDevelopment = process.env.NODE_ENV === "development";

// The pages that show a map.
export const MAP_PAGES = ["/trip", "/navigation", "/home"];

// Keep this rule the same as the one in src/lib/env.ts: only the exact word "google" counts.

// Pages whose map is always OpenStreetMap, whichever service the trip maps use: the place picker on Home.

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Do not announce which framework we use.
  poweredByHeader: false,

  async headers() {
    return [
      { source: "/:path*", headers: buildSecurityHeaders(isDevelopment) },
      // Pages that show a map may talk to the map service, and only those pages. When two rules
      // set the same header, the later one wins.
      ...MAP_PAGES.map((source) => ({
        source,
        headers: buildSecurityHeaders(isDevelopment, "googleWithOsmFallback"),
      })),
    ];
  },
  partialPrefetching: true,
  turbopack: {
    // This folder is the project, even if a stray package-lock.json sits in a folder above it.
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
