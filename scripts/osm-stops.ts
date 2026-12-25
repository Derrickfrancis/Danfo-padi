// Downloads the named bus stops OpenStreetMap has in the area the app covers, and lists the ones our
// data does not have yet, so they can be checked and added. It changes nothing by itself.
//
//   npm run osm-stops                 lists the stops we do not have yet
//   npm run osm-stops -- --all        lists every stop, with our nearest stop beside it
//   npm run osm-stops -- --save       also writes them all to scripts/osm-stops.json
//
// OpenStreetMap data is free to use, but say where it came from: "© OpenStreetMap contributors"
// (the app's map footer and README do). Only the map area is sent, nothing about you.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Stop } from "../src/lib/domain";
import {
  ISOLO_AREA,
  compareWithOurs,
  overpassQuery,
  parseOverpass,
} from "../src/lib/osm-stops";

const OVERPASS = "https://overpass-api.de/api/interpreter";

async function main(): Promise<number> {
  const all = process.argv.includes("--all");
  const save = process.argv.includes("--save");
  const ours = JSON.parse(
    readFileSync(join(process.cwd(), "src/data/stops.json"), "utf8"),
  ) as Stop[];

  const response = await fetch(OVERPASS, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      // A plain name for the script, as Overpass asks. Nothing personal.
      "User-Agent": "danfo-padi-data-script/1.0",
    },
    body: new URLSearchParams({ data: overpassQuery(ISOLO_AREA) }).toString(),
  });
  if (!response.ok) {
    console.error(`OpenStreetMap's server answered ${response.status}. Try again in a minute.`);
    return 1;
  }
  const stops = compareWithOurs(parseOverpass(await response.json()), ours);
  const shown = all ? stops : stops.filter((s) => s.isNew);

  console.log(
    `${stops.length} named stops in the area; ${stops.filter((s) => s.isNew).length} are not in our data.\n`,
  );
  for (const s of shown) {
    const near = s.nearest ? `${s.nearest.meters} m from our ${s.nearest.name}` : "no stop of ours";
    const tag = s.isNew ? "NEW " : "     ";
    console.log(
      `${tag}${s.name.padEnd(34)} ${s.lat.toFixed(6)},${s.lng.toFixed(6)}  ${s.kind.padEnd(8)} ${near}  (${s.osmId})`,
    );
  }
  if (save) {
    writeFileSync(join(process.cwd(), "scripts/osm-stops.json"), `${JSON.stringify(stops, null, 2)}\n`);
    console.log("\nSaved to scripts/osm-stops.json");
  }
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
