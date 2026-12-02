import { describe, expect, it } from "vitest";
import {
  centerOfStops,
  describePin,
  isInsideLagos,
  roundPin,
  type PickerStop,
} from "./pin";

const stops: PickerStop[] = [
  { id: "a", name: "Isolo market", lat: 6.53, lng: 3.332 },
  { id: "b", name: "Oshodi", lat: 6.556, lng: 3.344 },
];

describe("roundPin", () => {
  it("keeps about 11 metres of detail, no more", () => {
    expect(roundPin({ lat: 6.5299624, lng: 3.3319851 })).toEqual({
      lat: 6.53,
      lng: 3.332,
    });
    expect(roundPin({ lat: 6.53004, lng: 3.33196 })).toEqual({
      lat: 6.53,
      lng: 3.332,
    });
  });
});

describe("isInsideLagos", () => {
  it("accepts Lagos, and refuses other places and impossible numbers", () => {
    expect(isInsideLagos({ lat: 6.53, lng: 3.33 })).toBe(true);
    expect(isInsideLagos({ lat: 51.5, lng: -0.12 })).toBe(false);
    expect(isInsideLagos({ lat: Number.NaN, lng: 3.33 })).toBe(false);
    expect(isInsideLagos({ lat: 6.53, lng: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
  });
});

describe("centerOfStops", () => {
  it("is the middle of the stops, or the middle of Lagos when there are none", () => {
    const middle = centerOfStops(stops);
    expect(middle.lat).toBeCloseTo(6.543, 3);
    expect(middle.lng).toBeCloseTo(3.338, 3);
    expect(isInsideLagos(centerOfStops([]))).toBe(true);
  });
});

describe("describePin", () => {
  it("names the nearest stop and its distance when it is a short walk", () => {
    const result = describePin({ lat: 6.5303, lng: 3.332 }, stops);
    expect(result).toEqual({
      text: "Nearest stop: Isolo market, about 30 m away.",
      usable: true,
    });
  });

  it("warns that no routes start there when the nearest stop is too far to walk", () => {
    const result = describePin({ lat: 6.6, lng: 3.5 }, stops);
    expect(result.usable).toBe(true);
    expect(result.text).toContain("Nearest stop: Oshodi, about ");
    expect(result.text).toContain(" km away.");
    expect(result.text).toContain("too far to walk");
    expect(result.text).toContain("The purple dots are the stops we know.");
  });

  it("will not let someone choose a spot outside Lagos", () => {
    expect(describePin({ lat: 51.5, lng: -0.12 }, stops)).toEqual({
      text: "That spot is outside Lagos. Move the map back.",
      usable: false,
    });
  });

  it("copes with there being no stops at all", () => {
    expect(describePin({ lat: 6.53, lng: 3.33 }, [])).toEqual({
      text: "We do not have any stops yet.",
      usable: true,
    });
  });
});
