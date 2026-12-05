import { describe, expect, it } from "vitest";
import { buildGoogleMapsDirectionsUrl } from "./google-maps-directions";

describe("buildGoogleMapsDirectionsUrl", () => {
  it("creates a Google Maps directions link for the selected coordinates", () => {
    const url = new URL(
      buildGoogleMapsDirectionsUrl(
        { lat: 6.5244, lng: 3.3792 },
        { lat: 6.4474, lng: 3.3903 },
      ),
    );

    expect(url.origin).toBe("https://www.google.com");
    expect(url.pathname).toBe("/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("origin")).toBe("6.5244,3.3792");
    expect(url.searchParams.get("destination")).toBe("6.4474,3.3903");
  });
});
