import { describe, expect, it } from "vitest";
import {
  addressFor,
  labelForPosition,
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

describe("labelForPosition", () => {
  const stops: PickerStop[] = [
    { id: "a", name: "Isolo market", lat: 6.53, lng: 3.332 },
  ];

  it("says where you are in terms of our stops, or gives plain numbers far from them", () => {
    expect(labelForPosition({ lat: 6.53, lng: 3.332 }, stops)).toBe(
      "At Isolo market",
    );
    expect(labelForPosition({ lat: 6.5325, lng: 3.332 }, stops)).toBe(
      "Near Isolo market",
    );
    expect(labelForPosition({ lat: 6.6194, lng: 3.5105 }, stops)).toBe(
      "6.6194, 3.5105",
    );
    expect(labelForPosition({ lat: 6.6194, lng: 3.5105 }, [])).toBe(
      "6.6194, 3.5105",
    );
  });
});
