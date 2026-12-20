import { ALLOW_SEARCH_ENGINES, buildSitemap } from "@/lib/site";

// Next.js turns this into /sitemap.xml: the pages search engines should list.
export default function sitemap() {
  return buildSitemap(ALLOW_SEARCH_ENGINES);
}
