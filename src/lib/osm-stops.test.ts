import { describe, expect, it } from "vitest";
import { compareWithOurs, overpassQuery, parseOverpass } from "./osm-stops";

describe("OpenStreetMap stops", () => {
  const answer = {
    elements: [
      { type: "node", id: 1, lat: 6.4599, lon: 3.3118, tags: { name: "Mile 2", highway: "bus_stop" } },
      { type: "node", id: 2, lat: 6.45991, lon: 3.31181, tags: { name: "mile 2", public_transport: "platform" } },
      { type: "way", id: 3, center: { lat: 6.5545, lon: 3.3524 }, tags: { name: "Oshodi Terminal", amenity: "bus_station" } },
      { type: "node", id: 4, lat: 6.5, lon: 3.3, tags: {} },
      { type: "node", id: 5, tags: { name: "No position" } },
    ],
  };

  it("asks only for named stops inside the box", () => {
    const q = overpassQuery({ south: 6.45, west: 3.27, north: 6.57, east: 3.37 });
    expect(q).toContain('node["highway"="bus_stop"]["name"](6.45,3.27,6.57,3.37)');
  });

  it("keeps named stops with a position, once each", () => {
    const stops = parseOverpass(answer);
    expect(stops.map((s) => `${s.name}|${s.kind}|${s.osmId}`)).toEqual([
      "Mile 2|bus_stop|node/1",
      "Oshodi Terminal|station|way/3",
    ]);
    expect(parseOverpass(null)).toEqual([]);
  });

  it("marks the stops we do not have yet", () => {
    const ours = [{ id: "stop_oshodi", name: "Oshodi", lat: 6.554064, lng: 3.35268 }];
    const compared = compareWithOurs(parseOverpass(answer), ours);
    expect(compared.find((s) => s.name === "Mile 2")?.isNew).toBe(true);
    expect(compared.find((s) => s.name === "Oshodi Terminal")?.isNew).toBe(false);
  });
});
