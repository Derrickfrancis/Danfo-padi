// Starts Vitest from the project folder, spelled with a capital drive letter.
//
// On Windows, VS Code often opens the terminal in "c:\..." with a small drive letter. Vitest then
// loads itself under two spellings of the same folder, and every test file fails with "Cannot read
// properties of undefined (reading 'config')". Starting it from "C:\..." avoids that. On other
// systems this changes nothing. Arguments are passed straight to Vitest.

import { spawnSync } from "node:child_process";
import { join } from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitest = join(cwd, "node_modules", "vitest", "vitest.mjs");

const result = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exitCode = result.status ?? 1;
