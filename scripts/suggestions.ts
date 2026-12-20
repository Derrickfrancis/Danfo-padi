// Reviews riders' suggestions of missing stops and rides. Run it on your own computer:
//
//   npm run suggestions                       lists the suggestions waiting for a decision
//   npm run suggestions -- approve 3f2a91bc   marks suggestions as added to the data
//   npm run suggestions -- reject 7c01de45    marks suggestions as not used
//
// Approving does not change the app: add the stop or ride to the data first (for example with
// pin-stops, osm-stops and price-rides), then mark the suggestion approved.
// It uses the secret key in your own .env.local, which never leaves this computer.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnvText } from "../src/lib/env-file";
import { resolveIds } from "../src/lib/report-review";
import { readServerEnv } from "../src/lib/server-env";
import {
  fetchSuggestions,
  formatSuggestions,
  setSuggestionStatus,
} from "../src/lib/suggestion-review";

const USAGE = [
  "Reviewing suggestions",
  "",
  "  npm run suggestions                       list the suggestions waiting",
  "  npm run suggestions -- approve CODE...    mark suggestions as added to the data",
  "  npm run suggestions -- reject CODE...     mark suggestions as not used",
];

async function main(): Promise<number> {
  const [command = "pending", ...rest] = process.argv.slice(2);
  if (!["pending", "approve", "reject"].includes(command)) {
    console.log(USAGE.join("\n"));
    return command === "help" || command === "--help" ? 0 : 1;
  }
  let envText: string;
  try {
    envText = readFileSync(join(process.cwd(), ".env.local"), "utf8");
  } catch {
    console.error("Could not find .env.local here. Run this from the project folder.");
    return 1;
  }
  const values = parseEnvText(envText);
  const env = readServerEnv({
    SUPABASE_URL: values.SUPABASE_URL,
    SUPABASE_SECRET_KEY: values.SUPABASE_SECRET_KEY,
  });
  if (env.supabaseUrl === null || env.supabaseSecretKey === null) {
    console.error("The database settings in .env.local are missing or look wrong.");
    for (const problem of env.problems) console.error(` - ${problem}`);
    return 1;
  }
  const config = { url: env.supabaseUrl, secretKey: env.supabaseSecretKey };

  const pending = await fetchSuggestions(config, "pending");
  if (!pending) {
    console.error("Could not read the suggestions. Check your connection, the database settings, and that supabase/ride_suggestions.sql has been run.");
    return 1;
  }
  if (command === "pending") {
    console.log(formatSuggestions(pending.records).join("\n"));
    if (pending.skipped > 0) console.log(`\n${pending.skipped} row(s) looked wrong and were not shown.`);
    return 0;
  }
  const resolved = resolveIds(rest, pending.records);
  if ("error" in resolved) {
    console.error(resolved.error);
    return 1;
  }
  const status = command === "approve" ? "approved" : "rejected";
  if (!(await setSuggestionStatus(config, resolved.ids, status))) {
    console.error("Nothing was changed. Check your connection and try again.");
    return 1;
  }
  console.log(`Marked ${resolved.ids.length} suggestion(s) as ${status}.`);
  return 0;
}

// exitCode, not process.exit(): on Windows, exiting while a network request is closing crashes Node.
main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : "Something went wrong.");
    process.exitCode = 1;
  },
);
