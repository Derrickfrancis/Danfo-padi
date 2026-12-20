import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/theme.css"), "utf8");

// Reads the colours written between { and } for one selector.
function colours(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const block = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const found: Record<string, string> = {};
  for (const match of block.matchAll(
    /--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g,
  ))
    found[match[1]] = match[2];
  return found;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("the dark theme's colours", () => {
  const dark = colours(':root[data-theme="dark"]');

  // Every pair here is text on a background, so each must be easy to read (4.5 is the usual standard).
  const textPairs: [string, string, string][] = [
    ["ink", "surface", "body text"],
    ["ink", "primary-light", "text on a tinted panel"],
    ["muted", "surface", "small grey text"],
    ["muted", "primary-light", "small grey text on a tinted panel"],
    ["accent", "surface", "links and prices"],
    ["accent", "primary-light", "button text on a tinted panel"],
    ["primary-deep", "primary-light", "labels on a tinted panel"],
    ["primary-deep", "surface", "labels on a card"],
  ];

  it("has every colour it needs, as plain six-digit values", () => {
    for (const name of [
      "surface",
      "accent",
      "ink",
      "muted",
      "primary",
      "primary-deep",
      "primary-light",
      "line",
      "line-mid",
      "line-soft",
    ]) {
      expect(dark[name]).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("keeps every piece of text easy to read", () => {
    for (const [text, background, what] of textPairs) {
      const ratio = contrast(dark[text], dark[background]);
      expect(
        ratio >= 4.5,
        `${what}: ${text} on ${background} is only ${ratio.toFixed(2)}`,
      ).toBe(true);
    }
    expect(
      contrast("#FFFFFF", dark.primary) >= 4.5,
      "white button text on the purple fill",
    ).toBe(true);
  });

  it("keeps the phone-shaped frame lighter than the page around it", () => {
    const backdrop =
      /:root\[data-theme="dark"\] body\s*\{\s*background:\s*(#[0-9a-fA-F]{6})/.exec(
        css,
      )?.[1] ?? "";
    expect(luminance(dark.surface) > luminance(backdrop)).toBe(true);
  });
});

describe("the light theme's new colours", () => {
  it("are the brand purple on white, which is easy to read", () => {
    const light = colours("@theme");
    expect(light.surface.toLowerCase()).toBe("#ffffff");
    expect(contrast(light.accent, light.surface) >= 4.5).toBe(true);
  });
});
