import Link from "next/link";
import type { Point } from "@/lib/geo";
import { english, type MessageKey, type Translate } from "@/lib/messages";
import type { SortMode } from "@/lib/ranking";
import { buildRoutesHref } from "@/lib/routes-query";

// The three tabs on the Routes screen. They are the same trips in a different order.
const TABS: { sort: SortMode; label: MessageKey }[] = [
  { sort: "best", label: "routes.tab.best" },
  { sort: "cheapest", label: "routes.tab.cheapest" },
  { sort: "fastest", label: "routes.tab.fastest" },
];

type RouteTabsProps = {
  active: SortMode;
  origin: Point;
  destination: Point;
  t?: Translate;
};

export function RouteTabs({
  active,
  origin,
  destination,
  t = english,
}: RouteTabsProps) {
  return (
    <nav aria-label={t("routes.sort")} className="flex gap-2 px-6">
      {TABS.map((tab) => {
        const isActive = tab.sort === active;
        return (
          <Link
            key={tab.sort}
            href={buildRoutesHref(origin, destination, tab.sort)}
            // Each tab is a new search on the server, so do not run it just because it is visible.
            prefetch={false}
            aria-current={isActive ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-pill px-4 text-sm font-bold ${
              isActive
                ? "bg-primary text-white"
                : "bg-primary-light text-primary-deep"
            }`}
          >
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}
