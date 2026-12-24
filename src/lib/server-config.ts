import "server-only";
import { pickHelpProvider } from "./help-provider";
import { readServerEnv, type ServerEnv } from "./server-env";

// The settings that must never reach a browser. The "server-only" line above makes the build
// fail if any screen that runs on a phone ever imports this file.
export const serverEnv: ServerEnv = readServerEnv({
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
});

// Which AI answers on the Help screen (Google Gemini or Anthropic Claude), or null when the Help
// chat is off. The keys are read here and in the help route only, and never leave the server.
export const helpProvider = pickHelpProvider({
  HELP_AI_PROVIDER: process.env.HELP_AI_PROVIDER,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
});

