// A random code this phone keeps, sent with fare reports and suggestions so the automatic review can
// tell that three reports came from three different riders, not one rider three times. It says
// nothing about the person: it is made up on the phone, and the server only saves a scrambled form
// of it (src/lib/rider-hash.ts). Clearing the browser's data makes a new one.

const KEY = "danfo-padi:rider";
const CODE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Store = Pick<Storage, "getItem" | "setItem">;

export function getRiderId(
  store: Store | undefined = typeof window === "undefined"
    ? undefined
    : window.localStorage,
  makeCode: () => string = () => crypto.randomUUID(),
): string | null {
  try {
    if (!store) return null;
    const saved = store.getItem(KEY);
    if (saved && CODE.test(saved)) return saved;
    const code = makeCode().toLowerCase();
    if (!CODE.test(code)) return null;
    store.setItem(KEY, code);
    return code;
  } catch {
    return null; // private browsing or storage turned off: send without a code
  }
}
