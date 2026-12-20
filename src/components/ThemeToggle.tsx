"use client";

import { useT } from "@/hooks/useLanguage";
import { useThemeChoice } from "@/hooks/useThemeChoice";
import type { LangCode } from "@/lib/i18n";
import { nextThemeChoice, type ThemeChoice } from "@/lib/theme";
import { setThemeChoice } from "@/lib/theme-store";
import { iconButton } from "@/lib/ui";
import { MoonIcon, MonitorIcon, SunIcon } from "./Icons";

const ICONS: Record<ThemeChoice, typeof SunIcon> = {
  system: MonitorIcon,
  light: SunIcon,
  dark: MoonIcon,
};

const LOOKS = {
  // On a purple header: a see-through circle with a white icon.
  onPurple:
    "flex h-11 w-11 flex-none items-center justify-center rounded-pill bg-black/20 text-white",
  // On a plain header: the same round outline as the back button beside it.
  plain: iconButton,
};

// A round button that goes through System, Light and Dark. Every screen has one in its header.
export function ThemeToggle({
  variant = "onPurple",
  className = "",
  lang,
}: {
  variant?: keyof typeof LOOKS;
  className?: string;
  lang?: LangCode; // the language the server built the screen in, if it knew
}) {
  const t = useT(lang);
  const choice = useThemeChoice();
  const next = nextThemeChoice(choice);
  const Icon = ICONS[choice];

  return (
    <button
      type="button"
      onClick={() => setThemeChoice(next)}
      aria-label={t("theme.label", {
        current: t(`theme.${choice}`),
        next: t(`theme.${next}`),
      })}
      className={`${LOOKS[variant]} ${className}`}
    >
      <Icon size={22} />
    </button>
  );
}
