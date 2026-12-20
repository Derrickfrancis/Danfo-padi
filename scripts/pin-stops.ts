// Looks stops up on Google Maps and prints the best matches, so you can check a pin before you
// put it in src/data/stops.json. It changes nothing by itself.
//
//   npm run pin-stops -- "Bolade bus stop Oshodi" "Ajao Estate Isolo"

import { findPlace, googleKey } from "./google";

async function main(): Promise<number> {
  const queries = process.argv.slice(2).filter((query) => query.trim() !== "");
  if (queries.length === 0) {
    console.log('Usage: npm run pin-stops -- "Place name, Lagos" ...');
    return 1;
  }
  const key = googleKey();
  for (const query of queries.slice(0, 40)) {
    console.log(`\n${query}`);
    const candidates = await findPlace(key, query);
    if (candidates.length === 0) console.log("  (no match)");
    for (const place of candidates)
      console.log(`  ${place.lat}, ${place.lng}  ${place.name} | ${place.address}`);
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
