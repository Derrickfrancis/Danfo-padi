import { describe, expect, it } from "vitest";
import {
  cleanAddressQuery,
  createAddressSearch,
  MAX_ADDRESS_CHARS,
  type PlacesApi,
} from "./address-search";

describe("cleanAddressQuery", () => {
  it("tidies what was typed, and refuses searches that are too short", () => {
    expect(cleanAddressQuery("  Ikeja   City  Mall ")).toBe("Ikeja City Mall");
    expect(cleanAddressQuery("ab")).toBeNull();
    expect(cleanAddressQuery("   a  b   ")).toBeNull();
    expect(cleanAddressQuery("")).toBeNull();
  });

  it("removes control characters and never lets a search grow past the limit", () => {
    expect(cleanAddressQuery("Ikeja\u0000\u0007 Mall")).toBe("Ikeja Mall");
    expect(cleanAddressQuery("x".repeat(500))).toHaveLength(MAX_ADDRESS_CHARS);
  });
});

// A pretend Google Places library that records what it is asked.
function makePlaces(
  options: {
    location?: { lat: number; lng: number } | null;
    failFetch?: boolean;
  } = {},
) {
  const requests: {
    input: string;
    sessionToken: unknown;
    includedRegionCodes: string[];
  }[] = [];
  let tokensMade = 0;
  const fieldRequests: string[][] = [];

  class Token {
    id = ++tokensMade;
  }

  const api = {
    AutocompleteSessionToken: Token,
    AutocompleteSuggestion: {
      async fetchAutocompleteSuggestions(request: {
        input: string;
        sessionToken: unknown;
        includedRegionCodes: string[];
      }) {
        if (options.failFetch) throw new Error("denied");
        requests.push(request);
        const prediction = (id: string, main: string, secondary: string) => ({
          placePrediction: {
            placeId: id,
            text: { text: `${main}, ${secondary}` },
            mainText: { text: main },
            secondaryText: { text: secondary },
            toPlace: () => ({
              async fetchFields(fieldsRequest: { fields: string[] }) {
                fieldRequests.push(fieldsRequest.fields);
              },
              location:
                options.location === undefined
                  ? { lat: () => 6.60184, lng: () => 3.35151 }
                  : options.location === null
                    ? null
                    : {
                        lat: () => options.location!.lat,
                        lng: () => options.location!.lng,
                      },
              formattedAddress: `${main}, ${secondary}, Lagos, Nigeria`,
            }),
          },
        });
        return {
          suggestions: [
            prediction("p1", "Ikeja City Mall", "Obafemi Awolowo Way"),
            { placePrediction: null },
            prediction("p2", "Ikeja Along", "Lagos"),
          ],
        };
      },
    },
  } as unknown as PlacesApi;

  return {
    api,
    requests,
    tokensMade: () => tokensMade,
    fieldRequests: () => fieldRequests,
  };
}

describe("createAddressSearch", () => {
  it("asks only for Nigeria and Lagos, sends the cleaned text, and returns plain suggestions", async () => {
    const fake = makePlaces();
    const search = createAddressSearch(fake.api);
    const suggestions = await search.suggest("  Ikeja   city ");

    expect(fake.requests).toHaveLength(1);
    expect(fake.requests[0].input).toBe("Ikeja city");
    expect(fake.requests[0].includedRegionCodes).toEqual(["ng"]);
    expect(suggestions).toEqual([
      { id: "p1", main: "Ikeja City Mall", secondary: "Obafemi Awolowo Way" },
      { id: "p2", main: "Ikeja Along", secondary: "Lagos" },
    ]);
  });

  it("does not contact Google at all for a search that is too short", async () => {
    const fake = makePlaces();
    const search = createAddressSearch(fake.api);
    expect(await search.suggest("ik")).toEqual([]);
    expect(fake.requests).toHaveLength(0);
  });

  it("uses one session while typing, and starts a new one after a suggestion is chosen", async () => {
    const fake = makePlaces();
    const search = createAddressSearch(fake.api);
    await search.suggest("ikeja");
    await search.suggest("ikeja city");
    expect(fake.requests[0].sessionToken).toBe(fake.requests[1].sessionToken);

    await search.resolve("p1");
    await search.suggest("lekki");
    expect(fake.requests[2].sessionToken).not.toBe(
      fake.requests[0].sessionToken,
    );
    expect(fake.tokensMade()).toBe(2);
  });

  it("finds the exact spot for a chosen suggestion, rounded, asking for only the two details it needs", async () => {
    const fake = makePlaces();
    const search = createAddressSearch(fake.api);
    await search.suggest("ikeja");
    const resolved = await search.resolve("p1");

    expect(resolved).toEqual({
      label: "Ikeja City Mall, Obafemi Awolowo Way, Lagos, Nigeria",
      lat: 6.6018,
      lng: 3.3515,
    });
    expect(fake.fieldRequests()).toEqual([["location", "formattedAddress"]]);
  });

  it("refuses a spot that has no position, or is outside Lagos, or was never offered", async () => {
    for (const location of [null, { lat: 51.5, lng: -0.12 }]) {
      const search = createAddressSearch(makePlaces({ location }).api);
      await search.suggest("ikeja");
      expect(await search.resolve("p1")).toBeNull();
    }
    const search = createAddressSearch(makePlaces().api);
    expect(await search.resolve("never-offered")).toBeNull();
  });

  it("lets a failure from Google reach the caller, so the screen can say so", async () => {
    const search = createAddressSearch(makePlaces({ failFetch: true }).api);
    let failed = false;
    try {
      await search.suggest("ikeja");
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });
});
