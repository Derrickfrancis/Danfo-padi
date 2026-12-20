import {
  parseThemeChoice,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemeChoice,
} from "./theme";

const CHANGE_EVENT = "dp-theme-change";

// Used only if the browser will not let us save the choice (for example in private browsing), so the
// switch still works until the page is closed.
let unsavedChoice: ThemeChoice | null = null;

export function readThemeChoice(): ThemeChoice {
  try {
    return parseThemeChoice(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return unsavedChoice ?? "system";
  }
}

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

// Puts the theme on the page, working out what "system" means right now.
export function applyTheme(choice: ThemeChoice): ResolvedTheme {
  const resolved = resolveTheme(choice, systemPrefersDark());
  document.documentElement.setAttribute("data-theme", resolved);
  return resolved;
}

export function setThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, choice);
    unsavedChoice = null;
  } catch {
    unsavedChoice = choice;
  }
  applyTheme(choice);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Tells a screen when the choice changes, here or in another tab, and keeps "system" in step with the phone.
export function subscribeToTheme(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  const onSystemChange = () => {
    if (readThemeChoice() === "system") applyTheme("system");
    onChange();
  };
  const onStorage = (event: Event) => {
    const key = (event as StorageEvent).key;
    if (key === null || key === THEME_STORAGE_KEY) {
      applyTheme(readThemeChoice());
      onChange();
    }
  };

  media.addEventListener("change", onSystemChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
