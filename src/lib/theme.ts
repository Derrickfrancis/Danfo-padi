export type ThemeChoice = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

// Where the person's choice is kept, on this phone only.
export const THEME_STORAGE_KEY = "dp.theme.v1";

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

// Anything that is not exactly "light" or "dark" means "follow the phone".
export function parseThemeChoice(raw: string | null | undefined): ThemeChoice {
  return raw === "light" || raw === "dark" ? raw : "system";
}

export function resolveTheme(
  choice: ThemeChoice,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
}

// The order the switch goes through when tapped.
export function nextThemeChoice(choice: ThemeChoice): ThemeChoice {
  if (choice === "system") return "light";
  if (choice === "light") return "dark";
  return "system";
}

// A tiny script that runs before the page is drawn, so a person who chose dark never sees a flash of
// light. It is a fixed piece of text written here, and nothing a visitor types can ever reach it.
export function themeInitScript(): string {
  return (
    `(function(){try{var c=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});` +
    `var d=c==="dark"||(c!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);` +
    `document.documentElement.setAttribute("data-theme",d?"dark":"light");}catch(e){}})();`
  );
}
