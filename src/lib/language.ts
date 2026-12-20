import { LANGUAGES, LANG_STORAGE_KEY, type LangCode } from "./i18n";

// Browsers tell us when another tab changes storage, but not when this tab
// does. So we announce our own changes with this event name.
const LANG_CHANGED = "dp:lang-changed";

// The choice is kept in two places: storage, for the screens built on the phone, and a cookie, so
// the screens built on our server (routes, fare breakdown, navigation) arrive in the right language.
// The cookie holds only the two or three letters of the language code.
export const LANG_COOKIE = "dp_lang";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// Only the codes we offer are accepted, from storage, a cookie or anywhere else.
export function parseLanguage(value: unknown): LangCode | null {
  return LANGUAGES.find((l) => l.code === value)?.code ?? null;
}

function readCookie(): LangCode | null {
  try {
    const match = document.cookie
      .split(";")
      .map((part) => part.trim().split("="))
      .find(([name]) => name === LANG_COOKIE);
    return parseLanguage(match?.[1]);
  } catch {
    return null;
  }
}

function writeCookie(code: LangCode) {
  try {
    document.cookie = `${LANG_COOKIE}=${code}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  } catch {
    /* ignore: only the server-built screens will stay in English */
  }
}

function readStorage(): LangCode | null {
  try {
    return parseLanguage(localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return null;
  }
}

// React calls this once. We return a function that undoes what we set up.
export function subscribeToLanguage(onChange: () => void) {
  // A choice made before the cookie existed is copied into it, so the server learns it too.
  const saved = readStorage();
  if (saved !== null && readCookie() !== saved) writeCookie(saved);

  window.addEventListener("storage", onChange);
  window.addEventListener(LANG_CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LANG_CHANGED, onChange);
  };
}

// The saved language in this browser, or English if there is none.
export function getLanguage(): LangCode {
  return readStorage() ?? readCookie() ?? "en";
}

// What the server uses while building the page. It cannot see the browser.
export function getServerLanguage(): LangCode {
  return "en";
}

export function saveLanguage(code: LangCode) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, code);
  } catch {
    /* ignore: the cookie below still remembers it */
  }
  writeCookie(code);
  window.dispatchEvent(new Event(LANG_CHANGED));
}
