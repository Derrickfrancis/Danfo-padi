import { describe, expect, it } from "vitest";
import { decodePolyline, encodePolyline } from "./polyline";

describe("encoded road shapes", () => {
  it("reads Google's own example", () => {
    // The worked example from Google's documentation.
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });

  it("packs and unpacks Lagos points without losing more than a metre", () => {
    const points = [
      { lat: 6.530053, lng: 3.308411 },
      { lat: 6.531435, lng: 3.335998 },
      { lat: 6.554064, lng: 3.35268 },
    ];
    const back = decodePolyline(encodePolyline(points));
    expect(back).toHaveLength(3);
    back!.forEach((point, i) => {
      expect(point.lat).toBeCloseTo(points[i].lat, 5);
      expect(point.lng).toBeCloseTo(points[i].lng, 5);
    });
  });

  it("refuses text that is not an encoded line", () => {
    expect(decodePolyline("_p~iF")).toBeNull(); // a latitude with no longitude
    expect(decodePolyline("abc def")).toBeNull(); // a space is not allowed
    expect(decodePolyline("")).toEqual([]);
  });
});
