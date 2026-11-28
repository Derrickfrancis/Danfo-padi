import type { Metadata, MetadataRoute } from "next";

// The one switch that decides whether search engines may list this app.
// It stays false while the app is a private preview. Flip it to true on launch day,
// and update the test that guards it, so the change is always deliberate.
export const ALLOW_SEARCH_ENGINES = false;

// The contents of /robots.txt: who may look at which pages.
export function buildRobots(allow: boolean): MetadataRoute.Robots {
  return {
    rules: allow
      ? { userAgent: "*", allow: "/" }
      : { userAgent: "*", disallow: "/" },
  };
}

// The "please do not list this page" note added to every page's head.
export function buildRobotsMeta(allow: boolean): Metadata["robots"] {
  return allow ? undefined : { index: false, follow: false };
}
