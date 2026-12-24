export type RestConfig = { url: string; secretKey: string };

// Adds one row to a table, using Supabase's web interface. It returns true only if the row was saved.
// It never returns or logs anything Supabase said back, and never includes the key in an error.
export async function insertRow(
  config: RestConfig,
  table: string,
  row: object,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number | null }> {
  // Table names are fixed in our own code, but a wrong one must never be able to change the address.
  if (!/^[a-z_]{1,64}$/.test(table)) return { ok: false, status: null };

  try {
    const response = await fetchImpl(`${config.url}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        // The new secret keys go in this one header, and nowhere else.
        apikey: config.secretKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: null };
  }
}

// Saves a fare report or a suggestion. If the database has not had its rider_hash and network_hash
// columns added yet (supabase/auto_review.sql), Supabase refuses the row with 400, so it is saved
// again without them: a report is never lost for that.
export async function insertVoterRow<Row extends { rider_hash?: string; network_hash?: string }>(
  config: RestConfig,
  table: string,
  row: Row,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number | null }> {
  const first = await insertRow(config, table, row, fetchImpl);
  if (first.ok || first.status !== 400 || !("rider_hash" in row || "network_hash" in row))
    return first;
  const plain: Record<string, unknown> = { ...row };
  delete plain.rider_hash;
  delete plain.network_hash;
  return insertRow(config, table, plain, fetchImpl);
}
