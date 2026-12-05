import { describe, expect, it } from "vitest";
import { buildNavigateHref, buildTripHref } from "./trip-query";

describe("buildNavigateHref", () => {
  it("builds the same address as the fare breakdown, but for the guide page", () => {
    const origin = { lat: 6.533, lng: 3.329 };
    const destination = { lat: 6.53, lng: 3.379 };
    const tripId = "seg_a>seg_b";

    const href = buildNavigateHref(origin, destination, tripId);
    expect(href.startsWith("/navigation?")).toBe(true);
    expect(href).not.toContain(">");
    expect(href.slice("/navigation?".length)).toBe(
      buildTripHref(origin, destination, tripId).slice("/trip?".length),
    );
  });
});
