// Reviews the fare reports riders have sent. Run it on your own computer, from the project folder:
//
//   npm run reports                      lists the reports waiting for a decision
//   npm run reports -- approved          shows how approved reports compare with the fares we show
//   npm run reports -- approve 3f2a91bc  approves reports, using the 8-character codes from the list
//   npm run reports -- reject 7c01de45   rejects reports
//
// It uses the secret key in your own .env.local, which never leaves this computer.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnvText } from "../src/lib/env-file";
import {
  fetchReports,
  formatApproved,
  formatPending,
  resolveIds,
  setStatus,
} from "../src/lib/report-review";
import { readServerEnv } from "../src/lib/server-env";

const USAGE = [
  "Reviewing fare reports",
  "",
  "  npm run reports                       list the reports waiting for a decision",
  "  npm run reports -- approved           how approved reports compare with the fares we show",
  "  npm run reports -- approve CODE...    approve reports, using the 8-character codes from the list",
  "  npm run reports -- reject CODE...     reject reports",
];

const MODE_NAMES: Record<string, string> = {
  keke: "Keke",
  bus: "Bus",
  brt: "BRT",
  rail: "Train",
  ferry: "Ferry",
  walk: "Walk",
};

type Ride = {
  id: string;
  mode: string;
  description: string;
  fare_min: number;
  fare_max: number;
};

async function main(): Promise<number> {
  const [command = "pending", ...rest] = process.argv.slice(2);
  if (!["pending", "approved", "approve", "reject"].includes(command)) {
    console.log(USAGE.join("\n"));
    return command === "help" || command === "--help" ? 0 : 1;
  }

  const root = process.cwd();
  let envText: string;
  try {
    envText = readFileSync(join(root, ".env.local"), "utf8");
  } catch {
    console.error(
      "Could not find .env.local here. Run this from the project folder.",
    );
    return 1;
  }

  const values = parseEnvText(envText);
  const env = readServerEnv({
    SUPABASE_URL: values.SUPABASE_URL,
    SUPABASE_SECRET_KEY: values.SUPABASE_SECRET_KEY,
  });
  if (env.supabaseUrl === null || env.supabaseSecretKey === null) {
    console.error(
      "The database settings in .env.local are missing or look wrong:",
    );
    for (const problem of env.problems.length > 0
      ? env.problems
      : ["Set both SUPABASE_URL and SUPABASE_SECRET_KEY."]) {
      console.error(` - ${problem}`);
    }
    return 1;
  }
  const config = { url: env.supabaseUrl, secretKey: env.supabaseSecretKey };

  // The rides we know, so each report can be shown beside the fare we display.
  const rides = JSON.parse(
    readFileSync(join(root, "src/data/segments.json"), "utf8"),
  ) as Ride[];
  const byId = new Map(rides.map((ride) => [ride.id, ride]));
  const describe = (id: string) => {
    const ride = byId.get(id);
    return ride
      ? `${MODE_NAMES[ride.mode] ?? ride.mode}: ${ride.description}`
      : id;
  };
  const shown = (id: string) => byId.get(id);

  if (command === "approved") {
    const result = await fetchReports(config, "approved");
    if (!result)
      return fail(
        "Could not read the reports. Check your connection and the two database settings.",
      );
    console.log(formatApproved(result.records, describe, shown).join("\n"));
    return done(result.skipped);
  }

  // Everything else starts from the pending list.
  const pending = await fetchReports(config, "pending");
  if (!pending)
    return fail(
      "Could not read the reports. Check your connection and the two database settings.",
    );

  if (command === "pending") {
    console.log(formatPending(pending.records, describe, shown).join("\n"));
    return done(pending.skipped);
  }

  const resolved = resolveIds(rest, pending.records);
  if ("error" in resolved) return fail(resolved.error);

  const status = command === "approve" ? "approved" : "rejected";
  const saved = await setStatus(config, resolved.ids, status);
  if (!saved)
    return fail("The database did not accept the change. Nothing was changed.");
  console.log(
    `${status === "approved" ? "Approved" : "Rejected"} ${resolved.ids.length} report(s). Run "npm run reports" to see what is left.`,
  );
  return 0;
}

function fail(message: string): number {
  console.error(message);
  return 1;
}

function done(skipped: number): number {
  if (skipped > 0)
    console.log(
      `\n(${skipped} row(s) in the table did not look like reports and were left out.)`,
    );
  return 0;
}

main().then(
  (code) => process.exit(code),
  () => {
    console.error("Something unexpected went wrong. Nothing was changed.");
    process.exit(1);
  },
);
