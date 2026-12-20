import { afterEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "./theme";
import {
  applyTheme,
  readThemeChoice,
  setThemeChoice,
  subscribeToTheme,
} from "./theme-store";

afterEach(() => vi.unstubAllGlobals());

// A pretend browser: storage, the page, the phone's dark-mode setting, and the events that go between them.
function makeBrowser(
  options: {
    stored?: string;
    systemDark?: boolean;
    storageBroken?: boolean;
  } = {},
) {
  const store = new Map<string, string>(
    options.stored ? [[THEME_STORAGE_KEY, options.stored]] : [],
  );
  const attributes: Record<string, string> = {};
  const listeners = new Map<string, Set<(event: Event) => void>>();
  const mediaListeners = new Set<() => void>();
  let systemDark = options.systemDark ?? false;

  const win = {
    localStorage: {
      getItem: (key: string) => {
        if (options.storageBroken) throw new Error("blocked");
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (options.storageBroken) throw new Error("blocked");
        store.set(key, value);
      },
      removeItem: (key: string) => {
        if (options.storageBroken) throw new Error("blocked");
        store.delete(key);
      },
    },
    matchMedia: () => ({
      get matches() {
        return systemDark;
      },
      addEventListener: (_type: string, callback: () => void) =>
        mediaListeners.add(callback),
      removeEventListener: (_type: string, callback: () => void) =>
        mediaListeners.delete(callback),
    }),
    addEventListener: (type: string, callback: (event: Event) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(callback);
    },
    removeEventListener: (type: string, callback: (event: Event) => void) =>
      listeners.get(type)?.delete(callback),
    dispatchEvent: (event: Event) => {
      for (const callback of listeners.get(event.type) ?? []) callback(event);
      return true;
    },
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    documentElement: {
      setAttribute: (name: string, value: string) => (attributes[name] = value),
    },
  });

  return {
    store,
    attributes,
    flipSystem: (dark: boolean) => {
      systemDark = dark;
      for (const callback of mediaListeners) callback();
    },
    listenerCount: () =>
      [...listeners.values()].reduce((sum, set) => sum + set.size, 0) +
      mediaListeners.size,
  };
}

describe("readThemeChoice and setThemeChoice", () => {
  it("starts by following the phone, and remembers what the person picks", () => {
    const browser = makeBrowser({ systemDark: true });
    expect(readThemeChoice()).toBe("system");

    setThemeChoice("light");
    expect(browser.store.get(THEME_STORAGE_KEY)).toBe("light");
    expect(browser.attributes["data-theme"]).toBe("light"); // light wins even though the phone is dark
    expect(readThemeChoice()).toBe("light");

    setThemeChoice("system");
    expect(browser.store.has(THEME_STORAGE_KEY)).toBe(false);
    expect(browser.attributes["data-theme"]).toBe("dark"); // back to following the phone
  });

  it("ignores anything odd in storage", () => {
    makeBrowser({ stored: "<script>alert(1)</script>" });
    expect(readThemeChoice()).toBe("system");
  });

  it("still works for the rest of the visit when the browser will not save anything", () => {
    const browser = makeBrowser({ storageBroken: true });
    expect(() => setThemeChoice("dark")).not.toThrow();
    expect(browser.attributes["data-theme"]).toBe("dark");
    expect(readThemeChoice()).toBe("dark");
  });

  it("applyTheme puts the resolved theme on the page", () => {
    const browser = makeBrowser({ systemDark: true });
    expect(applyTheme("system")).toBe("dark");
    expect(applyTheme("light")).toBe("light");
    expect(browser.attributes["data-theme"]).toBe("light");
  });
});

describe("subscribeToTheme", () => {
  it("tells the screen about changes, and follows the phone only while set to 'system'", () => {
    const browser = makeBrowser({ systemDark: false });
    let notified = 0;
    subscribeToTheme(() => (notified += 1));

    setThemeChoice("system");
    expect(notified).toBe(1);

    browser.flipSystem(true); // the phone goes dark while we follow it
    expect(browser.attributes["data-theme"]).toBe("dark");
    expect(notified).toBe(2);

    setThemeChoice("light");
    browser.flipSystem(false);
    browser.flipSystem(true); // the phone changes, but the person chose light
    expect(browser.attributes["data-theme"]).toBe("light");
  });

  it("stops listening when asked", () => {
    const browser = makeBrowser();
    const stop = subscribeToTheme(() => {});
    expect(browser.listenerCount()).toBeGreaterThan(0);
    stop();
    expect(browser.listenerCount()).toBe(0);
  });
});
