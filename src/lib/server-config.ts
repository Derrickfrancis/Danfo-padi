import "server-only";
import { readServerEnv, type ServerEnv } from "./server-env";

// The settings that must never reach a browser. The "server-only" line above makes the build
// fail if any screen that runs on a phone ever imports this file.
export const serverEnv: ServerEnv = readServerEnv({
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
});

// The help assistant is on only when the server has an Anthropic API key. The key itself is read by
// the Anthropic SDK from ANTHROPIC_API_KEY and never leaves the server.
export const helpAssistantOn = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
