"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { LangCode } from "@/lib/i18n";
import { getLanguage, subscribeToLanguage } from "@/lib/language";
import { translator, type Translate } from "@/lib/messages";

// The language the person chose. "serverLang" is what the server used to build this screen, if it
// knew (it reads the cookie), so the first draw matches it and nothing flickers. Screens built
// without it start in English and switch as soon as the phone has said what was chosen.
export function useLanguage(serverLang: LangCode = "en"): LangCode {
  return useSyncExternalStore(
    subscribeToLanguage,
    getLanguage,
    () => serverLang,
  );
}

// The phrasebook for the chosen language.
export function useT(serverLang?: LangCode): Translate {
  const lang = useLanguage(serverLang);
  return useMemo(() => translator(lang), [lang]);
}
