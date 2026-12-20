import { describe, expect, it } from "vitest";
import {
  nextThemeChoice,
  parseThemeChoice,
  resolveTheme,
  THEME_STORAGE_KEY,
  themeInitScript,
} from "./theme";

describe("parseThemeChoice, resolveTheme and nextThemeChoice", () => {
  it("only trusts the two exact words, and treats anything else as following the phone", () => {
    expect(parseThemeChoice("dark")).toBe("dark");
    expect(parseThemeChoice("light")).toBe("light");
    for (const raw of [
      null,
      undefined,
      "",
      "system",
      "DARK",
      "dark ",
      "blue",
      "<script>",
    ])
      expect(parseThemeChoice(raw)).toBe("system");
  });

  it("works out the real theme, with the phone's setting only mattering for 'system'", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("goes round system, light, dark and back", () => {
    expect(nextThemeChoice("system")).toBe("light");
    expect(nextThemeChoice("light")).toBe("dark");
    expect(nextThemeChoice("dark")).toBe("system");
  });
});

// Runs the script against pretend page, storage and phone settings.
function runScript(options: {
  stored?: string | null;
  systemDark?: boolean;
  storageThrows?: boolean;
}) {
  const attributes: Record<string, string> = {};
  const localStorage = {
    getItem: (key: string) => {
      if (options.storageThrows) throw new Error("blocked");
      return key === THEME_STORAGE_KEY ? (options.stored ?? null) : null;
    },
  };
  const window = {
    matchMedia: () => ({ matches: options.systemDark ?? false }),
  };
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => (attributes[name] = value),
    },
  };
  new Function("localStorage", "window", "document", themeInitScript())(
    localStorage,
    window,
    document,
  );
  return attributes["data-theme"];
}

describe("themeInitScript", () => {
  it("sets the theme the person chose, or follows the phone when they have not chosen", () => {
    expect(runScript({ stored: "dark" })).toBe("dark");
    expect(runScript({ stored: "light", systemDark: true })).toBe("light");
    expect(runScript({ stored: null, systemDark: true })).toBe("dark");
    expect(runScript({ stored: null, systemDark: false })).toBe("light");
    expect(runScript({ stored: "nonsense", systemDark: true })).toBe("dark");
  });

  it("never throws, even when the browser will not allow storage", () => {
    expect(runScript({ storageThrows: true })).toBeUndefined(); // leaves the page in its normal light theme
  });

  it("is a fixed piece of text with nothing in it that varies", () => {
    expect(themeInitScript()).toBe(themeInitScript());
    expect(themeInitScript()).toContain('"dp.theme.v1"');
    expect(themeInitScript().length).toBeLessThan(400);
  });
});
