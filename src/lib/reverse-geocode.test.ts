import { describe, expect, it } from "vitest";
import {
  addressFor,
  bestAddress,
  closestStop,
  coordinatesLabel,
  nearbyAddressFor,
  type GeocoderApi,
} from "./reverse-geocode";
import type { PickerStop } from "./pin";

const geocoderReturning = (
  results: Parameters<typeof bestAddress>[0],
): GeocoderApi => ({
  async geocode() {
    return { results: [...results] };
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

describe("bestAddress", () => {
  // What Google really answered for a spot in Oshodi, shortened.
  const oshodi = [
    {
      formatted_address: "H82W+P92, Papa Ajao, Lagos 102215, Lagos, Nigeria",
      types: ["bar", "establishment", "point_of_interest"],
      geometry: { location_type: "ROOFTOP" },
    },
    {
      formatted_address: "H82W+Q5 Lagos, Nigeria",
      types: ["plus_code"],
      geometry: { location_type: "GEOMETRIC_CENTER" },
    },
    {
      formatted_address: "Oworoshoki-Oshodi-Apapa Expy, Papa Ajao, Lagos 102215, Lagos, Nigeria",
      types: ["route"],
      geometry: { location_type: "GEOMETRIC_CENTER" },
    },
    {
      formatted_address:
        "43 Oshodi - Oworonshoki Express Way Service Ln, Orile Oshodi, Lagos 102215, Lagos, Nigeria",
      types: ["premise", "street_address"],
      geometry: { location_type: "ROOFTOP" },
    },
  ];

  it("picks the full street address with a house number, even when it is not listed first", () => {
    expect(bestAddress(oshodi)).toBe(
      "43 Oshodi - Oworonshoki Express Way Service Ln, Orile Oshodi, Lagos 102215, Lagos, Nigeria",
    );
  });

  it("never picks an address that is really a plus code", () => {
    expect(bestAddress(oshodi.slice(0, 3))).toBe(
      "Oworoshoki-Oshodi-Apapa Expy, Papa Ajao, Lagos 102215, Lagos, Nigeria",
    );
    expect(bestAddress(oshodi.slice(0, 2))).toBeNull();
  });

  it("prefers a rooftop address to one estimated along the street", () => {
    expect(
      bestAddress([
        {
          formatted_address: "16 Shongobiyi St, Isolo",
          types: ["street_address"],
          geometry: { location_type: "RANGE_INTERPOLATED" },
        },
        {
          formatted_address: "14 Shongobiyi St, Isolo",
          types: ["street_address"],
          geometry: { location_type: "ROOFTOP" },
        },
      ]),
    ).toBe("14 Shongobiyi St, Isolo");
  });

  it("keeps Google's order between equally good addresses", () => {
    expect(
      bestAddress([
        { formatted_address: "1 A St", types: ["street_address"] },
        { formatted_address: "2 B St", types: ["street_address"] },
      ]),
    ).toBe("1 A St");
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

describe("nearbyAddressFor", () => {
  const point = { lat: 6.55, lng: 3.34 };
  const placesWith = (places: { formattedAddress?: string | null }[], fail = false) => {
    const requests: unknown[] = [];
    return {
      requests,
      api: {
        Place: {
          searchNearby: async (request: unknown) => {
            requests.push(request);
            if (fail) throw new Error("refused");
            return { places };
          },
        },
      },
    };
  };

  it("gives the address of the nearest place, asking only close by and by distance", async () => {
    const { api, requests } = placesWith([
      { formattedAddress: "  12 Ladipo  St, Mushin, Lagos " },
      { formattedAddress: "Somewhere else" },
    ]);
    expect(await nearbyAddressFor(api, point)).toBe("12 Ladipo St, Mushin, Lagos");
    expect(requests[0]).toMatchObject({
      locationRestriction: { center: point, radius: 60 },
      rankPreference: "DISTANCE",
    });
  });

  it("skips plus codes and empty addresses, and gives nothing on failure", async () => {
    expect(
      await nearbyAddressFor(
        placesWith([{ formattedAddress: "H82W+P92, Lagos" }, { formattedAddress: "" }, { formattedAddress: "Oshodi, Lagos" }]).api,
        point,
      ),
    ).toBe("Oshodi, Lagos");
    expect(await nearbyAddressFor(placesWith([]).api, point)).toBeNull();
    expect(await nearbyAddressFor(placesWith([], true).api, point)).toBeNull();
  });
});
