import { z } from "zod";

// The project address looks like https://abcdefghijklmnop.supabase.co, with nothing after it.
const SupabaseUrl = z
  .string()
  .regex(/^https:\/\/[a-z0-9]{8,40}\.supabase\.co$/);

// A secret key starts with sb_secret_, then letters, digits, dashes and underscores.
const SecretKey = z.string().regex(/^sb_secret_[A-Za-z0-9_-]{20,200}$/);

export type ServerEnv = {
  supabaseUrl: string | null; // null means the database is switched off
  supabaseSecretKey: string | null;
  problems: string[]; // plain sentences for us. They never contain the values themselves.
};

type RawServerEnv = {
  SUPABASE_URL?: string | undefined;
  SUPABASE_SECRET_KEY?: string | undefined;
};

const isBlank = (value: string | undefined) =>
  value === undefined || value === "";

// Reads the settings that must stay on the server. Nothing here is required: with none set,
// the database features are simply off. A setting that looks wrong is reported and not used.
export function readServerEnv(raw: RawServerEnv): ServerEnv {
  const problems: string[] = [];
  let supabaseUrl: string | null = null;
  let supabaseSecretKey: string | null = null;

  if (!isBlank(raw.SUPABASE_URL)) {
    const parsed = SupabaseUrl.safeParse(raw.SUPABASE_URL);
    if (parsed.success) supabaseUrl = parsed.data;
    else
      problems.push(
        "SUPABASE_URL should look like https://yourprojectref.supabase.co, with no slash at the end.",
      );
  }

  const key = raw.SUPABASE_SECRET_KEY;
  if (!isBlank(key)) {
    const parsed = SecretKey.safeParse(key);
    if (parsed.success) {
      supabaseSecretKey = parsed.data;
    } else if (key?.startsWith("sb_publishable_")) {
      problems.push(
        "SUPABASE_SECRET_KEY holds the publishable key. The server needs the secret key, which starts with sb_secret_.",
      );
    } else if (key?.startsWith("eyJ")) {
      problems.push(
        "SUPABASE_SECRET_KEY holds an old-style key. Create and use a secret key, which starts with sb_secret_.",
      );
    } else {
      problems.push(
        "SUPABASE_SECRET_KEY does not look like a secret key. Check for spaces, quotes, or a missing part.",
      );
    }
  }

  // One without the other is a mistake worth saying out loud.
  if (
    (supabaseUrl === null) !== (supabaseSecretKey === null) &&
    problems.length === 0
  ) {
    problems.push(
      "Set both SUPABASE_URL and SUPABASE_SECRET_KEY, or neither. The database stays off until both are set.",
    );
  }

  // The database is only on when both settings are good.
  const on = supabaseUrl !== null && supabaseSecretKey !== null;
  return {
    supabaseUrl: on ? supabaseUrl : null,
    supabaseSecretKey: on ? supabaseSecretKey : null,
    problems,
  };
}
