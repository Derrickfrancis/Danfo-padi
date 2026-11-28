import { describe, expect, it } from "vitest";
import { readPublicEnv } from "./env";

// An obviously fake key that has the shape of a real one.
const fakeKey = `AIza${"x".repeat(35)}`;

describe("readPublicEnv", () => {
  it("accepts a key that looks right", () => {
    expect(readPublicEnv({ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: fakeKey })).toEqual(
      {
        mapProvider: "osm",
        googleMapsApiKey: fakeKey,
        problems: [],
      },
    );
  });

  it("needs no settings at all: it uses OpenStreetMap, with no key and no complaints", () => {
    const plain = { mapProvider: "osm", googleMapsApiKey: null, problems: [] };
    expect(readPublicEnv({})).toEqual(plain);
    expect(
      readPublicEnv({ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: undefined }),
    ).toEqual(plain);
    expect(
      readPublicEnv({
        NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "",
        NEXT_PUBLIC_MAP_PROVIDER: "",
      }),
    ).toEqual(plain);
  });

  it("refuses a key that was pasted wrongly, and says so", () => {
    const wrong = [
      `"${fakeKey}"`, // quotation marks
      ` ${fakeKey}`, // a space in front
      `${fakeKey} `, // a space at the end
      `${fakeKey}\n`, // a line break
      "short",
      "x".repeat(101),
      `${fakeKey}!`,
      `key=${fakeKey}`,
    ];
    for (const value of wrong) {
      const result = readPublicEnv({ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: value });
      expect(result.googleMapsApiKey).toBeNull();
      expect(result.problems).toHaveLength(1);
    }
  });

  it("chooses Google only when the setting says exactly google", () => {
    expect(
      readPublicEnv({
        NEXT_PUBLIC_MAP_PROVIDER: "google",
        NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: fakeKey,
      }),
    ).toEqual({
      mapProvider: "google",
      googleMapsApiKey: fakeKey,
      problems: [],
    });
    expect(readPublicEnv({ NEXT_PUBLIC_MAP_PROVIDER: "osm" }).mapProvider).toBe(
      "osm",
    );

    // Anything else falls back to OpenStreetMap, and is reported.
    for (const odd of ["Google", "mapbox", " google", "google "]) {
      const result = readPublicEnv({
        NEXT_PUBLIC_MAP_PROVIDER: odd,
        NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: fakeKey,
      });
      expect(result.mapProvider).toBe("osm");
      expect(result.problems).toHaveLength(1);
    }
  });

  it("says so when Google is chosen but there is no usable key", () => {
    const result = readPublicEnv({ NEXT_PUBLIC_MAP_PROVIDER: "google" });
    expect(result.mapProvider).toBe("google");
    expect(result.googleMapsApiKey).toBeNull();
    expect(result.problems).toHaveLength(1);
  });

  it("never repeats the values it was given", () => {
    const result = readPublicEnv({
      NEXT_PUBLIC_MAP_PROVIDER: "secret-provider-name",
      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "my-secret-value-that-is-not-a-key!",
    });
    expect(JSON.stringify(result)).not.toContain("secret");
  });
});
