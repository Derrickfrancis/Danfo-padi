import { describe, expect, it } from "vitest";
import {
  addressFor,
  closestStop,
  coordinatesLabel,
  type GeocoderApi,
} from "./reverse-geocode";
import type { PickerStop } from "./pin";

const geocoderReturning = (
  results: { formatted_address?: string; types?: string[] }[],
): GeocoderApi => ({
  async geocode() {
    return { results };
  },
});

describe("addressFor", () => {
  const point = { lat: 6.53, lng: 3.332 };

  it("returns the first real address", async () => {
    const geocoder = geocoderReturning([
      {
        formatted_address: "12  Isolo Road, Isolo, Lagos",
        types: ["street_address"],
      },
    ]);
    expect(await addressFor(geocoder, point)).toBe(
      "12 Isolo Road, Isolo, Lagos",
    );
  });

  it("skips a plus code, which is a code and not an address", async () => {
    const geocoder = geocoderReturning([
      { formatted_address: "RMVR+X3 Lagos", types: ["plus_code"] },
      { formatted_address: "Isolo Road, Lagos", types: ["route"] },
    ]);
    expect(await addressFor(geocoder, point)).toBe("Isolo Road, Lagos");
  });

  it("returns nothing when there is no result, or the lookup fails", async () => {
    expect(await addressFor(geocoderReturning([]), point)).toBeNull();
    expect(
      await addressFor(geocoderReturning([{ types: ["route"] }]), point),
    ).toBeNull();
    const broken: GeocoderApi = {
      async geocode() {
        throw new Error("not allowed");
      },
    };
    expect(await addressFor(broken, point)).toBeNull();
  });

  it("never returns a very long address", async () => {
    const geocoder = geocoderReturning([
      { formatted_address: "a".repeat(900) },
    ]);
    expect((await addressFor(geocoder, point))?.length).toBe(200);
  });
});

describe("closestStop", () => {
  const stops: PickerStop[] = [
    { id: "a", name: "Isolo market", lat: 6.53, lng: 3.332 },
    { id: "b", name: "Oshodi", lat: 6.554, lng: 3.3527 },
  ];

  it("finds the nearest stop and how far it is, however far away", () => {
    const here = closestStop({ lat: 6.5325, lng: 3.332 }, stops);
    expect(here?.name).toBe("Isolo market");
    expect(here?.meters).toBeGreaterThan(250);
    expect(here?.meters).toBeLessThan(300);
    expect(closestStop({ lat: 6.56, lng: 3.36 }, stops)?.name).toBe("Oshodi");
    expect(closestStop({ lat: 6.6194, lng: 3.5105 }, stops)?.meters).toBeGreaterThan(10000);
  });

  it("gives nothing when there are no stops", () => {
    expect(closestStop({ lat: 6.53, lng: 3.332 }, [])).toBeNull();
  });
});

describe("coordinatesLabel", () => {
  it("shows the exact position to about a metre", () => {
    expect(coordinatesLabel({ lat: 6.523556, lng: 3.321758 })).toBe(
      "6.52356, 3.32176",
    );
    expect(coordinatesLabel({ lat: 6.5, lng: 3.3 })).toBe("6.50000, 3.30000");
  });
});
