import { describe, expect, it } from "vitest";
import type { Segment } from "./domain";
import { LANGUAGES } from "./i18n";
import { parseLanguage } from "./language";
import { ALL_MESSAGES, english, translator, type MessageKey } from "./messages";
import { reasonText } from "./ranking";
import { buildTripRows, describeRide, formatMinutes } from "./trip-format";

const words = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("the phrasebook", () => {
  it("has every language we offer on the Welcome screen", () => {
    expect(Object.keys(ALL_MESSAGES).sort()).toEqual(
      LANGUAGES.map((language) => language.code).sort(),
    );
  });

  it("fills in the same {words} in every language, so no name or number goes missing", () => {
    const english = ALL_MESSAGES.en;
    for (const [code, messages] of Object.entries(ALL_MESSAGES)) {
      for (const key of Object.keys(english) as MessageKey[]) {
        expect({ code, key, words: words(messages[key]) }).toEqual({
          code,
          key,
          words: words(english[key]),
        });
      }
    }
  });

  it("has no empty phrases", () => {
    for (const messages of Object.values(ALL_MESSAGES))
      for (const text of Object.values(messages))
        expect(text.trim()).not.toBe("");
  });

  it("fills in values, and leaves an unknown {word} showing so a mistake is visible", () => {
    const t = translator("pcm");
    expect(t("step.walkTo", { stop: "Oshodi" })).toBe("Waka go Oshodi");
    expect(t("step.walkTo")).toBe("Waka go {stop}");
  });

  it("gives one phrasebook per language", () => {
    expect(translator("en")).toBe(english);
    expect(translator("ig")).toBe(translator("ig"));
  });
});

describe("parseLanguage", () => {
  it("accepts only the codes we offer", () => {
    expect(parseLanguage("ig")).toBe("ig");
    expect(parseLanguage("pcm")).toBe("pcm");
    expect(parseLanguage("fr")).toBeNull();
    expect(parseLanguage("ig; Path=/")).toBeNull();
    expect(parseLanguage(undefined)).toBeNull();
  });
});

const leg: Segment = {
  id: "seg_bus_jakande_gate_oshodi",
  route_id: "route_bus_jakande_gate_oshodi",
  from_stop_id: "stop_jakande_gate",
  to_stop_id: "stop_oshodi",
  mode: "bus",
  description: "Jakande Gate to Oshodi (korope)",
  time_min: 20,
  time_max: 30,
  fare_type: "range",
  fare_min: 600,
  fare_max: 700,
  source: "survey",
  confidence: "medium",
};
const names: Record<string, string> = {
  stop_jakande_gate: "Jakande Gate",
  stop_oshodi: "Oshodi",
};
const stopName = (id: string) => names[id];

describe("screens in another language", () => {
  it("keeps our English ride description in English", () => {
    expect(describeRide(leg, english, stopName)).toBe(
      "Jakande Gate to Oshodi (korope)",
    );
  });

  it("builds the ride line from stop names in another language, keeping the note in brackets", () => {
    expect(describeRide(leg, translator("pcm"), stopName)).toBe(
      "Jakande Gate go Oshodi (korope)",
    );
    expect(describeRide(leg, translator("ig"), stopName)).toBe(
      "Site na Jakande Gate gaa Oshodi (korope)",
    );
  });

  it("translates the walking rows and the minutes", () => {
    const rows = buildTripRows(
      {
        journey: { id: leg.id, legs: [leg] },
        access: {
          stop: { id: "stop_jakande_gate", name: "Jakande Gate" },
          meters: 200,
          walkMinutes: 3,
        } as never,
        egress: {
          stop: { id: "stop_oshodi", name: "Oshodi" },
          meters: 0,
          walkMinutes: 0,
        } as never,
      },
      translator("yo"),
      stopName,
    );
    expect(rows[0]).toMatchObject({
      tag: "RÌN",
      text: "Rìn lọ sí Jakande Gate (nǹkan bí ìṣẹ́jú 3)",
    });
    expect(rows[1]).toMatchObject({ tag: "BUS", fare: "₦600–700" });
    expect(formatMinutes(5, 9, translator("ha"))).toBe("5–9 minti");
  });

  it("says the reason line on a route card in the chosen language", () => {
    expect(reasonText({ kind: "cheapest", transfers: 1 })).toBe(
      "Cheapest, with one transfer",
    );
    expect(reasonText({ kind: "only", transfers: 0 }, translator("pcm"))).toBe(
      "Na only this road we see, you no go change motor",
    );
  });
});
