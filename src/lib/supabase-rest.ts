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
