"use client";

import { useSyncExternalStore } from "react";
import type { ThemeChoice } from "@/lib/theme";
import { readThemeChoice, subscribeToTheme } from "@/lib/theme-store";

// The person's theme choice. On the server, and for the first draw, it says "system"; then it
// switches to what is really saved, without a warning.
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    subscribeToTheme,
    readThemeChoice,
    () => "system",
  );
}
