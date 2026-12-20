import { ALLOW_SEARCH_ENGINES, buildRobots } from "@/lib/site";

// Next.js turns this into /robots.txt.
export default function robots() {
  return buildRobots(ALLOW_SEARCH_ENGINES);
}
