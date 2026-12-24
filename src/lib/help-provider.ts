// Which AI company answers on the Help screen. Google's Gemini has a free plan; Anthropic's Claude
// is paid. With both keys set, Claude is used unless HELP_AI_PROVIDER says otherwise, so adding an
// Anthropic key later is all it takes to switch.

export type HelpProvider =
  { name: "google"; model: string } | { name: "anthropic"; model: string };

// Flash-Lite has the most generous free daily allowance of Google's models. Override it with
// GEMINI_MODEL if Google retires it or you want a different one.
export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
export const ANTHROPIC_MODEL = "claude-opus-5-5";

// The model name goes into Google's web address, so only plain model names are accepted.
const MODEL_NAME = /^[a-z0-9][a-z0-9.-]{0,63}$/;

type RawHelpEnv = {
  HELP_AI_PROVIDER?: string | undefined;
  GEMINI_API_KEY?: string | undefined;
  GEMINI_MODEL?: string | undefined;
  ANTHROPIC_API_KEY?: string | undefined;
};

const isSet = (value: string | undefined) => Boolean(value?.trim());

// Returns the provider to use, or null when the Help chat is off (no usable key).
export function pickHelpProvider(env: RawHelpEnv): HelpProvider | null {
  const geminiModel = env.GEMINI_MODEL?.trim().toLowerCase() ?? "";
  const google: HelpProvider | null = isSet(env.GEMINI_API_KEY)
    ? {
        name: "google",
        model: MODEL_NAME.test(geminiModel)
          ? geminiModel
          : DEFAULT_GEMINI_MODEL,
      }
    : null;
  const anthropic: HelpProvider | null = isSet(env.ANTHROPIC_API_KEY)
    ? { name: "anthropic", model: ANTHROPIC_MODEL }
    : null;

  const choice = env.HELP_AI_PROVIDER?.trim().toLowerCase();
  if (choice === "google") return google;
  if (choice === "anthropic") return anthropic;
  return anthropic ?? google;
}
