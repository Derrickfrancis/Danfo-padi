import { describe, expect, it } from "vitest";
import { buildOptions, stepActive } from "./suggestion-options";

const places = [
  { id: "s1", name: "Isolo market", area: "Isolo", lat: 6.53, lng: 3.332 },
];
const addresses = [{ id: "g1", main: "Ikeja City Mall", secondary: "Ikeja" }];

describe("buildOptions", () => {
  it("lists our own stops first, then addresses, each with its own key", () => {
    const options = buildOptions(places, addresses);
    expect(options.map((option) => option.kind)).toEqual(["stop", "address"]);
    expect(options.map((option) => option.key)).toEqual([
      "stop-s1",
      "address-g1",
    ]);
    expect(buildOptions([], [])).toEqual([]);
  });
});

describe("stepActive", () => {
  it("moves down and up, wrapping round, and starts from nothing highlighted", () => {
    expect(stepActive(-1, 3, "down")).toBe(0);
    expect(stepActive(0, 3, "down")).toBe(1);
    expect(stepActive(2, 3, "down")).toBe(0);
    expect(stepActive(-1, 3, "up")).toBe(2);
    expect(stepActive(0, 3, "up")).toBe(2);
    expect(stepActive(2, 3, "up")).toBe(1);
  });

  it("stays at nothing when there is nothing to highlight", () => {
    expect(stepActive(0, 0, "down")).toBe(-1);
    expect(stepActive(-1, 0, "up")).toBe(-1);
  });
});
