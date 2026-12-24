import type { Segment, Stop } from "./domain";
import { distanceMeters } from "./geo";
import type { LatLng } from "./polyline";

// The rules for adding riders' fare reports and suggestions to the app without a person checking
// each one (npm run auto-review, which runs every night on GitHub).
//
// Google Maps can tell that a place exists, where it is and how far apart two places are by road,
// but not that a bus runs there or what it costs. So riders decide: nothing goes in until 12
// different riders, from at least 3 networks, have sent the same thing. Google Maps is only used
// to find where a place is, and plainly impossible amounts and rides are still turned away.

export const AUTO_RULES = {
  ridersForFare: 12, // different riders who report about the same fare for a ride
  ridersForRide: 12, // different riders who suggest the same ride
  ridersForRideFare: 12, // and who give about the same fare for it, for their fare to be used
  ridersForStop: 12, // different riders who suggest the same stop
  networksNeeded: 3, // and they must come from at least this many internet addresses
  maxAgeDays: 90, // older reports no longer count, and unconfirmed ones are closed
  agreeFactor: 1.5, // a rider's fare agrees if it is within 1.5 times the middle one, up or down
  plausibleLow: 0.4, // a report below 0.4 times the lowest fare we show is not believed
  plausibleHigh: 2.5, // nor one above 2.5 times the highest
  ruleLow: 0.4, // a suggested ride's fare is not believed below 0.4 times the fare rule's estimate
  ruleHigh: 2.5, // nor above 2.5 times it
  sameStopMeters: 250, // a suggested place this close to one of our stops is that stop
  onLineMeters: 200, // a new stop this close to a line's road joins that line
  coverage: { center: { lat: 6.535, lng: 3.33 }, radiusMeters: 25_000 },
  maxRideKm: { keke: 12, bus: 40 },
} as const;

// Who sent something, as the server scrambled it: a random code kept on the rider's phone and their
// internet address, each turned into a code that cannot be turned back.
export type Voter = {
  rider_hash?: string | null;
  network_hash?: string | null;
};

// Reports sent before riders had codes count together as one rider.
const riderOf = (v: Voter) => v.rider_hash ?? "unknown";
const networkOf = (v: Voter) => v.network_hash ?? "unknown";

export function countVoters(votes: readonly Voter[]): {
  riders: number;
  networks: number;
} {
  return {
    riders: new Set(votes.map(riderOf)).size,
    networks: new Set(votes.map(networkOf)).size,
  };
}

export function enoughVoters(votes: readonly Voter[], riders: number): boolean {
  const count = countVoters(votes);
  return (
    count.riders >= riders &&
    count.networks >= Math.min(riders, AUTO_RULES.networksNeeded)
  );
}

const ageDays = (createdAt: string, now: Date) =>
  (now.getTime() - new Date(createdAt).getTime()) / 86_400_000;

export const roundTo50 = (n: number) => Math.max(50, Math.round(n / 50) * 50);

function middle(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}

function quantile(sorted: readonly number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

// One amount per rider (the middle of what they sent), so one rider sending ten reports still
// counts once.
function perRider<T extends Voter>(
  votes: readonly T[],
  amount: (v: T) => number,
) {
  const byRider = new Map<string, number[]>();
  for (const v of votes) {
    const list = byRider.get(riderOf(v)) ?? [];
    list.push(amount(v));
    byRider.set(riderOf(v), list);
  }
  return [...byRider.values()].map(middle);
}

// The fare range riders agree on, rounded to ₦50: from the lowest to the highest of a few riders,
// or the middle half once there are five or more, so one high or low amount does not stretch it.
export function agreedRange(amounts: readonly number[]): {
  min: number;
  max: number;
} {
  const sorted = [...amounts].sort((a, b) => a - b);
  const [lo, hi] =
    sorted.length >= 5
      ? [quantile(sorted, 0.25), quantile(sorted, 0.75)]
      : [sorted[0], sorted[sorted.length - 1]];
  return { min: roundTo50(lo), max: roundTo50(hi) };
}

export type Closed = { id: string; note: string };

// ---------- Fare reports ----------

export type FareVote = Voter & {
  id: string;
  paid: number;
  created_at: string;
  status: "pending" | "approved";
};

export type FareDecision = {
  segmentId: string;
  approve: Closed[];
  reject: Closed[];
  newFare: { min: number; max: number } | null; // null: the ride's fare stays as it is
};

// Decides what riders' reports for one ride add up to.
export function decideFare(
  segment: Pick<Segment, "id" | "fare_min" | "fare_max">,
  votes: readonly FareVote[],
  now: Date,
): FareDecision {
  const decision: FareDecision = {
    segmentId: segment.id,
    approve: [],
    reject: [],
    newFare: null,
  };
  const live: FareVote[] = [];
  for (const v of votes) {
    const old = ageDays(v.created_at, now) > AUTO_RULES.maxAgeDays;
    const believable =
      v.paid >= segment.fare_min * AUTO_RULES.plausibleLow &&
      v.paid <= segment.fare_max * AUTO_RULES.plausibleHigh;
    if (v.status === "pending" && !believable)
      decision.reject.push({
        id: v.id,
        note: "auto: far from the fare we show",
      });
    else if (!old && believable) live.push(v);
  }

  // Riders far from the others are left out, so one odd amount cannot pull the fare.
  const centre = live.length ? middle(perRider(live, (v) => v.paid)) : 0;
  const agreeing = live.filter(
    (v) =>
      v.paid <= centre * AUTO_RULES.agreeFactor &&
      v.paid >= centre / AUTO_RULES.agreeFactor,
  );
  const settled = enoughVoters(agreeing, AUTO_RULES.ridersForFare);

  for (const v of live) {
    if (v.status !== "pending") continue;
    if (!agreeing.includes(v)) {
      if (settled)
        decision.reject.push({
          id: v.id,
          note: "auto: far from what other riders paid",
        });
    } else if (settled)
      decision.approve.push({
        id: v.id,
        note: "auto: other riders paid the same",
      });
  }
  // A pending report nobody confirmed in time is closed.
  for (const v of votes) {
    const closed = [...decision.approve, ...decision.reject].some(
      (c) => c.id === v.id,
    );
    if (
      v.status === "pending" &&
      !closed &&
      ageDays(v.created_at, now) > AUTO_RULES.maxAgeDays
    )
      decision.reject.push({
        id: v.id,
        note: "auto: no other rider confirmed it in 90 days",
      });
  }

  if (settled) {
    const range = agreedRange(perRider(agreeing, (v) => v.paid));
    if (range.min !== segment.fare_min || range.max !== segment.fare_max)
      decision.newFare = range;
  }
  return decision;
}

// ---------- Places riders type ----------

// "Ikotun Bus-stop", "ikotun busstop" and " IKOTUN " all become "ikotun".
export function normalizePlace(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\b(bus[\s-]*stop|busstop|bustop|b\/stop|park|garage)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// One of our stops whose name or other name is what the rider typed, if there is exactly one.
export function stopNamed(text: string, stops: readonly Stop[]): Stop | null {
  const wanted = normalizePlace(text);
  if (!wanted) return null;
  const names = (s: Stop) =>
    [s.name, s.name.replace(/\(.*?\)/g, ""), s.local_alias ?? ""]
      .map(normalizePlace)
      .filter(Boolean);
  const found = stops.filter((s) => names(s).includes(wanted));
  return found.length === 1 ? found[0] : null;
}

export function nearestStop(
  point: LatLng,
  stops: readonly Stop[],
  maxMeters: number,
): Stop | null {
  let best: Stop | null = null;
  let bestMeters = maxMeters;
  for (const s of stops) {
    const m = distanceMeters(point, s);
    if (m <= bestMeters) {
      best = s;
      bestMeters = m;
    }
  }
  return best;
}

export const inCoverage = (p: LatLng) =>
  distanceMeters(p, AUTO_RULES.coverage.center) <=
  AUTO_RULES.coverage.radiusMeters;

// A place a rider named, once we know where it is: one of our stops, or a place Google found.
export type Place = {
  key: string;
  lat: number;
  lng: number;
  stopId: string | null;
  googleName: string;
};

// A new stop's name. Riders' own words are used when they match what Google calls the place, since
// riders know the local name. Otherwise Google's name is the name and the riders' words the other
// name, so search finds it either way. Anything that does not look like a place name is not used.
export function newStopName(
  riderTexts: readonly string[],
  googleName: string,
  googleAddress: string,
): { name: string; alias?: string } {
  const looksLikeName = (t: string) =>
    /^[\p{L}\p{N}][\p{L}\p{N} .,'()&/-]{1,39}$/u.test(t);
  const counts = new Map<string, { text: string; n: number }>();
  for (const raw of riderTexts) {
    const text = raw.replace(/\s+/g, " ").trim();
    const key = normalizePlace(text);
    if (!key || !looksLikeName(text)) continue;
    const entry = counts.get(key) ?? { text, n: 0 };
    entry.n += 1;
    counts.set(key, entry);
  }
  const common = [...counts.values()].sort((a, b) => b.n - a.n)[0]?.text;
  const google = looksLikeName(googleName.trim()) ? googleName.trim() : null;
  if (!common) return { name: google ?? "New stop" };
  const titled = common.replace(/\b\p{Ll}/gu, (c) => c.toUpperCase());
  const googleWords = new Set(
    normalizePlace(`${googleName} ${googleAddress}`).split(" "),
  );
  const shared = normalizePlace(common)
    .split(" ")
    .some((w) => w.length >= 3 && googleWords.has(w));
  if (shared || !google) return { name: titled };
  return { name: google, alias: titled };
}

export function stopIdFor(name: string, taken: ReadonlySet<string>): string {
  const base = `stop_${normalizePlace(name).replace(/ /g, "_").slice(0, 40) || "new"}`;
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}_${n}`;
  return id;
}

// ---------- Where a new stop sits on a line ----------

// How far a point is from a road drawn as a list of points, in metres. Close enough for a city.
export function metersFromLine(p: LatLng, line: readonly LatLng[]): number {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const xy = (q: LatLng) => ({ x: q.lng * 111_320 * k, y: q.lat * 110_540 });
  const P = xy(p);
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < line.length; i += 1) {
    const A = xy(line[i]);
    const B = xy(line[i + 1]);
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const len = dx * dx + dy * dy;
    const t = len
      ? Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.y - A.y) * dy) / len))
      : 0;
    best = Math.min(
      best,
      Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy)),
    );
  }
  if (line.length === 1) best = distanceMeters(p, line[0]);
  return best;
}

export type Line = { mode: string; stops: readonly string[] };

// The line and the two stops a new stop lies between, if it is close enough to a line's road.
// `shapeOf` gives the road between two neighbouring stops of a line, when we have it.
export function spotOnLine(
  p: LatLng,
  lines: readonly Line[],
  shapeOf: (
    mode: string,
    fromId: string,
    toId: string,
  ) => readonly LatLng[] | null,
): { line: number; after: number; meters: number } | null {
  let best: { line: number; after: number; meters: number } | null = null;
  lines.forEach((line, li) => {
    for (let i = 0; i + 1 < line.stops.length; i += 1) {
      const shape = shapeOf(line.mode, line.stops[i], line.stops[i + 1]);
      if (!shape || shape.length === 0) continue;
      const meters = metersFromLine(p, shape);
      if (meters <= AUTO_RULES.onLineMeters && (!best || meters < best.meters))
        best = { line: li, after: i, meters };
    }
  });
  return best;
}

// ---------- Suggested rides ----------

export type RideVote = Voter & {
  id: string;
  created_at: string;
  fare: number | null;
};

// What riders' suggested fares for a new ride add up to, next to the fare rule's estimate: an
// agreed range if enough riders gave believable fares, otherwise null (the rule's estimate is used).
export function suggestedRideFare(
  votes: readonly RideVote[],
  rule: { min: number; max: number },
): { min: number; max: number } | null {
  const believable = votes.filter(
    (v) =>
      v.fare !== null &&
      v.fare >= rule.min * AUTO_RULES.ruleLow &&
      v.fare <= rule.max * AUTO_RULES.ruleHigh,
  );
  if (!enoughVoters(believable, AUTO_RULES.ridersForRideFare)) return null;
  const amounts = perRider(believable, (v) => v.fare!);
  const centre = middle(amounts);
  const agreeing = amounts.filter(
    (a) =>
      a <= centre * AUTO_RULES.agreeFactor &&
      a >= centre / AUTO_RULES.agreeFactor,
  );
  return agreeing.length >= AUTO_RULES.ridersForRideFare ? agreedRange(agreeing) : null;
}

export const isTooOld = (createdAt: string, now: Date) =>
  ageDays(createdAt, now) > AUTO_RULES.maxAgeDays;

// The kind of vehicle in our data for what the rider chose. BRT and "other" are not added
// automatically: BRT has its own fixed fares and lanes.
export function modeFor(
  vehicle: string | null,
): { mode: "bus" | "keke"; vehicle?: string } | null {
  if (vehicle === "keke") return { mode: "keke" };
  if (vehicle === "danfo") return { mode: "bus" };
  if (vehicle === "korope") return { mode: "bus", vehicle: "korope" };
  return null;
}
