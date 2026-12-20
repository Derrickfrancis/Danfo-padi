// Reads the lines of a .env file that look like NAME=value. Blank lines and comments are ignored, and
// the value is taken as written, with no quote handling, because our files do not use quotes.
export function parseEnvText(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (match) values[match[1]] = match[2].trim();
  }
  return values;
}
