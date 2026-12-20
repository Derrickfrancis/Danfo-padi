import type { Metadata, MetadataRoute } from "next";

// The one switch that decides whether search engines may list this app.
// It was false while the app was a private preview, and is true since launch (2026-12-20).
// Change it only together with the test that guards it, so the change is always deliberate.
export const ALLOW_SEARCH_ENGINES = true;

// Where people can write to us. A placeholder for now: the Gmail account for the app has not been
// created yet. Gmail does not allow hyphens, so the app's name is written with a dot.
export const CONTACT_EMAIL = "danfo.padi@gmail.com";

// The pages worth finding in a search. Routes, trips and navigation depend on what someone
// searched for, and saved trips live only on a phone, so they are left out.
const PUBLIC_PAGES = ["/", "/home", "/privacy"] as const;

type SiteEnv = {
  NEXT_PUBLIC_SITE_URL?: string | undefined;
  VERCEL_PROJECT_PRODUCTION_URL?: string | undefined;
};

// The address the site is published at, with no slash at the end. NEXT_PUBLIC_SITE_URL wins (set it
// when you add your own domain); on Vercel the production address is known automatically; on your
// own computer it is localhost. Anything that does not look like a plain web address is ignored.
export function siteUrl(env: SiteEnv): string {
  const chosen = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (chosen && /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(chosen))
    return chosen.replace(/\/$/, "");
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel && /^[a-z0-9.-]+$/i.test(vercel)) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const SITE_URL = siteUrl({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
});

// The contents of /robots.txt: who may look at which pages, and where the page list is.
export function buildRobots(
  allow: boolean,
  base: string = SITE_URL,
): MetadataRoute.Robots {
  return allow
    ? {
        rules: { userAgent: "*", allow: "/", disallow: "/api/" },
        sitemap: `${base}/sitemap.xml`,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}

// The contents of /sitemap.xml: the pages a search engine should list. Empty while private.
export function buildSitemap(
  allow: boolean,
  base: string = SITE_URL,
): MetadataRoute.Sitemap {
  if (!allow) return [];
  return PUBLIC_PAGES.map((path) => ({
    url: `${base}${path === "/" ? "" : path}`,
    changeFrequency: "weekly",
    priority: path === "/home" ? 1 : path === "/" ? 0.8 : 0.3,
  }));
}

// The "please do not list this page" note added to every page's head.
export function buildRobotsMeta(allow: boolean): Metadata["robots"] {
  return allow ? undefined : { index: false, follow: false };
}
