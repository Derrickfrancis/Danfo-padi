import { createHmac } from "node:crypto";

// Lets the automatic review tell different riders apart without knowing who anyone is.
//
// Each phone keeps a random code (src/lib/rider-id.ts). The server never saves that code or the
// rider's internet address: it saves a scrambled form of each, made with a secret key that only the
// server has, so neither can be turned back into the code or the address.

export type VoterHashes = {
  rider_hash: string | null;
  network_hash: string | null;
};

const RIDER_CODE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isRiderCode = (value: unknown): value is string =>
  typeof value === "string" && RIDER_CODE.test(value);

function scramble(secret: string, label: string, value: string): string {
  return createHmac("sha256", secret)
    .update(`danfo-padi:${label}:${value}`)
    .digest("hex")
    .slice(0, 32);
}

// `clientKey` is the rider's internet address as getClientKey found it, or "unknown".
export function voterHashes(
  secret: string | null,
  riderCode: string | null,
  clientKey: string,
): VoterHashes {
  if (!secret) return { rider_hash: null, network_hash: null };
  return {
    rider_hash:
      riderCode && isRiderCode(riderCode)
        ? scramble(secret, "rider", riderCode.toLowerCase())
        : null,
    network_hash:
      clientKey && clientKey !== "unknown"
        ? scramble(secret, "network", clientKey)
        : null,
  };
}
