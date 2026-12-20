import "server-only";
import { cookies } from "next/headers";
import type { LangCode } from "./i18n";
import { LANG_COOKIE, parseLanguage } from "./language";
import { translator, type Translate } from "./messages";

// The language this visitor chose, read from the cookie the phone sets. Call it only inside a part
// of the page that is built for each visitor, because it reads the request.
export async function getRequestLanguage(): Promise<LangCode> {
  const store = await cookies();
  return parseLanguage(store.get(LANG_COOKIE)?.value) ?? "en";
}

export async function getRequestTranslator(): Promise<{
  lang: LangCode;
  t: Translate;
}> {
  const lang = await getRequestLanguage();
  return { lang, t: translator(lang) };
}
