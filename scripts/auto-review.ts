// Adds riders' fare reports and suggestions to the app by itself, once several riders agree and
// Google Maps confirms the places. It runs every night on GitHub (.github/workflows/auto-review.yml)
// and can be run by hand from the project folder:
//
//   npm run auto-review -- --dry-run   says what it would do, and changes nothing
//   npm run auto-review                changes the data files and saves its decisions
//   npm run auto-review -- --mark      marks the saved decisions in the database, once the
//                                      changed data has been published, and deletes shared
//                                      trips that were used or are older than 90 days
//
// The rules are in src/lib/auto-review.ts. Its output names rides and stops only: nothing a rider
// typed is printed, because GitHub keeps the output of every run.
//
// It uses the settings in .env.local (on GitHub, written from the repository's secrets).

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  AUTO_RULES,
  decideFare,
  enoughVoters,
  inCoverage,
  isTooOld,
  modeFor,
  nearestStop,
  newStopName,
  spotOnLine,
  stopIdFor,
  stopNamed,
  suggestedRideFare,
  type Closed,
  type FareVote,
  type Line,
  type Place,
} from "../src/lib/auto-review";
import type { Route, RouteStop, Segment, Stop } from "../src/lib/domain";
import { parseEnvText } from "../src/lib/env-file";
import { FARE_RULES, fareForTrip, rideMinutes } from "../src/lib/fare-rule";
import { distanceMeters } from "../src/lib/geo";
import { checkNetwork } from "../src/lib/network-checks";
import { decodePolyline, type LatLng } from "../src/lib/polyline";
import { readServerEnv } from "../src/lib/server-env";
import { learnFromTrips, type TripVote } from "../src/lib/trip-learning";
import { driveTime, findPlace, googleKey, type PlaceCandidate } from "./google";

const root = process.cwd();
const dataPath = (name: string) => join(root, "src/data", `${name}.json`);
const planPath = join(root, "scripts/rule-rides.json");
const decisionsPath = join(root, ".auto-review/decisions.json");
const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(path, "utf8")) as T;
const writeJson = (path: string, value: unknown) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};

type Table = "fare_reports" | "ride_suggestions" | "trip_traces";
type Decision = {
  table: Table;
  id: string;
  status: "approved" | "rejected";
  note: string;
};
type Config = { url: string; secretKey: string };
type Plan = {
  note?: string;
  rides: {
    mode: "bus" | "keke";
    vehicle?: string;
    road?: string;
    from: string;
    to: string;
  }[];
  corridors?: {
    mode: "bus" | "keke";
    vehicle?: string;
    road?: string;
    stops: string[];
  }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HASH = /^[0-9a-f]{32}$/;
const MAX_GOOGLE_LOOKUPS = 100; // a night's ceiling on place searches, well inside the daily cap

// Today in Lagos, which is one hour ahead of UTC all year.
const lagosToday = () =>
  new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

function loadConfig(): Config {
  const env = readServerEnv(
    parseEnvText(readFileSync(join(root, ".env.local"), "utf8")),
  );
  if (!env.supabaseUrl || !env.supabaseSecretKey)
    throw new Error(
      "SUPABASE_URL and SUPABASE_SECRET_KEY are needed in .env.local.",
    );
  return { url: env.supabaseUrl, secretKey: env.supabaseSecretKey };
}

async function getRows(
  config: Config,
  table: Table,
  query: string,
): Promise<Record<string, unknown>[]> {
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
    headers: { apikey: config.secretKey },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(`Supabase answered ${response.status} for ${table}.`);
  const json = (await response.json()) as unknown;
  return Array.isArray(json) ? (json as Record<string, unknown>[]) : [];
}

const str = (v: unknown, max = 400) =>
  typeof v === "string" && v.length <= max ? v : null;
const hash = (v: unknown) => (typeof v === "string" && HASH.test(v) ? v : null);

// ---------- Marking decisions in the database ----------

async function mark(config: Config): Promise<number> {
  let decisions: Decision[];
  try {
    decisions = readJson<Decision[]>(decisionsPath);
  } catch {
    console.log("No saved decisions to mark.");
    return deleteOldTrips(config);
  }
  const groups = new Map<string, Decision[]>();
  for (const d of decisions) {
    if (!UUID.test(d.id)) continue;
    const key = `${d.table}|${d.status}|${d.note}`;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  let failed = 0;
  for (const group of groups.values()) {
    const { table, status, note } = group[0];
    for (let i = 0; i < group.length; i += 50) {
      const ids = group.slice(i, i + 50).map((d) => d.id);
      const send = (body: object) =>
        fetch(
          `${config.url}/rest/v1/${table}?id=in.(${ids.join(",")})&status=eq.pending`,
          {
            method: "PATCH",
            headers: {
              apikey: config.secretKey,
              "Content-Type": "application/json",
              Prefer: "return=minimal",
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(15_000),
          },
        );
      // A shared trip is not kept once it has been decided: it is deleted.
      if (table === "trip_traces") {
        const response = await fetch(
          `${config.url}/rest/v1/trip_traces?id=in.(${ids.join(",")})`,
          {
            method: "DELETE",
            headers: { apikey: config.secretKey, Prefer: "return=minimal" },
            signal: AbortSignal.timeout(15_000),
          },
        );
        if (!response.ok) {
          failed += ids.length;
          console.error(`Could not delete ${ids.length} trip(s). Status: ${response.status}`);
        }
        continue;
      }
      let response = await send({ status, review_note: note.slice(0, 120) });
      // Before supabase/auto_review.sql is run there is no review_note column.
      if (response.status === 400) response = await send({ status });
      if (!response.ok) {
        failed += ids.length;
        console.error(
          `Could not mark ${ids.length} row(s) in ${table}. Status: ${response.status}`,
        );
      }
    }
  }
  console.log(
    `Marked ${decisions.length - failed} decision(s) in the database.`,
  );
  failed += await deleteOldTrips(config);
  if (failed === 0) writeJson(decisionsPath, []);
  return failed === 0 ? 0 : 1;
}

// Every shared trip and every remark is deleted after 90 days, decided or not.
async function deleteOldTrips(config: Config): Promise<number> {
  const before = new Date(
    Date.now() - AUTO_RULES.maxAgeDays * 86_400_000,
  ).toISOString();
  let failed = 0;
  for (const table of ["trip_traces", "trip_remarks"]) {
    const response = await fetch(
      `${config.url}/rest/v1/${table}?created_at=lt.${before}`,
      {
        method: "DELETE",
        headers: { apikey: config.secretKey, Prefer: "return=minimal" },
        signal: AbortSignal.timeout(15_000),
      },
    ).catch(() => null);
    // 404: the table's file in supabase/ has not been run yet, so there is nothing to delete.
    if (response && (response.ok || response.status === 404)) continue;
    console.error(`Could not delete old ${table}. Status: ${response?.status ?? "none"}`);
    failed += 1;
  }
  return failed;
}

// ---------- Deciding ----------

async function review(config: Config, dryRun: boolean): Promise<number> {
  const now = new Date();
  const today = lagosToday();
  const since = new Date(
    now.getTime() - AUTO_RULES.maxAgeDays * 86_400_000,
  ).toISOString();
  const stops = readJson<Stop[]>(dataPath("stops"));
  let segments = readJson<Segment[]>(dataPath("segments"));
  const plan = readJson<Plan>(planPath);
  const shapes = readJson<Record<string, string>>(dataPath("segment-shapes"));
  const decisions: Decision[] = [];
  const close = (
    table: Table,
    status: Decision["status"],
    items: readonly Closed[],
  ) => {
    for (const c of items)
      decisions.push({ table, id: c.id, status, note: c.note });
  };
  const changes: string[] = [];

  // ----- Fare reports -----
  const reportRows = [
    ...(await getRows(
      config,
      "fare_reports",
      "select=*&status=eq.pending&order=created_at.asc&limit=2000",
    )),
    ...(await getRows(
      config,
      "fare_reports",
      `select=*&status=eq.approved&created_at=gte.${since}&limit=2000`,
    )),
  ];
  const votesByRide = new Map<string, FareVote[]>();
  for (const row of reportRows) {
    const id = str(row.id);
    const segmentId = str(row.segment_id, 64);
    const createdAt = str(row.created_at, 64);
    const paid = row.paid_naira;
    if (
      !id ||
      !UUID.test(id) ||
      !segmentId ||
      !createdAt ||
      typeof paid !== "number"
    )
      continue;
    if (row.status !== "pending" && row.status !== "approved") continue;
    const list = votesByRide.get(segmentId) ?? [];
    list.push({
      id,
      paid,
      created_at: createdAt,
      status: row.status,
      rider_hash: hash(row.rider_hash),
      network_hash: hash(row.network_hash),
    });
    votesByRide.set(segmentId, list);
  }
  for (const [segmentId, votes] of votesByRide) {
    const segment = segments.find((s) => s.id === segmentId);
    if (!segment) {
      close(
        "fare_reports",
        "rejected",
        votes
          .filter((v) => v.status === "pending")
          .map((v) => ({
            id: v.id,
            note: "auto: this ride is no longer in the app",
          })),
      );
      continue;
    }
    const d = decideFare(segment, votes, now);
    close("fare_reports", "approved", d.approve);
    close("fare_reports", "rejected", d.reject);
    if (d.newFare) {
      const was =
        segment.fare_min === segment.fare_max
          ? `${segment.fare_min}`
          : `${segment.fare_min}-${segment.fare_max}`;
      Object.assign(segment, {
        fare_min: d.newFare.min,
        fare_max: d.newFare.max,
        fare_type: d.newFare.min === d.newFare.max ? "fixed" : "range",
        source: "user_report",
        confidence: "medium",
        verified_at: today,
      });
      changes.push(
        `Fare of ${segment.description}: N${was} -> N${d.newFare.min}-${d.newFare.max}`,
      );
    }
  }

  // ----- Suggestions -----
  const suggestionRows = await getRows(
    config,
    "ride_suggestions",
    "select=*&status=eq.pending&order=created_at.asc&limit=2000",
  );
  const key = googleKey();
  let lookups = 0;
  const found = new Map<
    string,
    { place: Place; candidate: PlaceCandidate | null } | null
  >();

  // Where a place a rider named is: one of our stops, or a place Google found in the area we cover.
  async function resolve(text: string | null) {
    if (!text) return null;
    const cacheKey = text.toLowerCase().trim();
    if (found.has(cacheKey)) return found.get(cacheKey)!;
    let result: { place: Place; candidate: PlaceCandidate | null } | null =
      null;
    const named = stopNamed(text, stops);
    if (named) {
      result = {
        place: {
          key: named.id,
          lat: named.lat,
          lng: named.lng,
          stopId: named.id,
          googleName: named.name,
        },
        candidate: null,
      };
    } else if (lookups < MAX_GOOGLE_LOOKUPS) {
      lookups += 1;
      const best = (await findPlace(key, `${text}, Lagos`).catch(() => []))[0];
      if (best && best.id && inCoverage(best)) {
        const near = nearestStop(best, stops, AUTO_RULES.sameStopMeters);
        result = near
          ? {
              place: {
                key: near.id,
                lat: near.lat,
                lng: near.lng,
                stopId: near.id,
                googleName: near.name,
              },
              candidate: best,
            }
          : {
              place: {
                key: `g:${best.id}`,
                lat: best.lat,
                lng: best.lng,
                stopId: null,
                googleName: best.name,
              },
              candidate: best,
            };
      }
    }
    found.set(cacheKey, result);
    return result;
  }

  // The lines that can take a new stop: the corridors and rides this project prices by rule.
  const lines: (Line & { kind: "corridor" | "ride"; index: number })[] = [
    ...(plan.corridors ?? []).map((c, index) => ({
      mode: c.mode,
      stops: c.stops,
      kind: "corridor" as const,
      index,
    })),
    ...plan.rides.map((r, index) => ({
      mode: r.mode,
      stops: [r.from, r.to],
      kind: "ride" as const,
      index,
    })),
  ];
  const shapeOf = (mode: string, from: string, to: string): LatLng[] | null => {
    const encoded =
      shapes[
        `seg_${mode}_${from.replace(/^stop_/, "")}_${to.replace(/^stop_/, "")}`
      ];
    return encoded ? decodePolyline(encoded) : null;
  };
  const takenIds = new Set(stops.map((s) => s.id));
  function addStop(candidate: PlaceCandidate, riderTexts: string[]): Stop {
    const { name, alias } = newStopName(
      riderTexts,
      candidate.name,
      candidate.address,
    );
    const area = nearestStop(candidate, stops, 50_000)?.area ?? "Lagos";
    const stop: Stop = {
      id: stopIdFor(name, takenIds),
      name,
      ...(alias ? { local_alias: alias } : {}),
      area,
      lat: candidate.lat,
      lng: candidate.lng,
      type: "bus_stop",
    };
    takenIds.add(stop.id);
    stops.push(stop);
    return stop;
  }

  type Pending = {
    id: string;
    created_at: string;
    rider_hash: string | null;
    network_hash: string | null;
  };
  const pendingOf = (row: Record<string, unknown>): Pending | null => {
    const id = str(row.id);
    const createdAt = str(row.created_at, 64);
    return id && UUID.test(id) && createdAt
      ? {
          id,
          created_at: createdAt,
          rider_hash: hash(row.rider_hash),
          network_hash: hash(row.network_hash),
        }
      : null;
  };
  const tooOld = (items: readonly Pending[], note: string) =>
    items
      .filter((p) => isTooOld(p.created_at, now))
      .map((p) => ({ id: p.id, note }));

  // Stops: two riders naming the same place on one of our lines.
  const stopGroups = new Map<
    string,
    {
      place: Place;
      candidate: PlaceCandidate | null;
      texts: string[];
      votes: Pending[];
    }
  >();
  for (const row of suggestionRows.filter((r) => r.kind === "stop")) {
    const p = pendingOf(row);
    if (!p) continue;
    const text = str(row.place, 80);
    const where = await resolve(text);
    if (!where) {
      close(
        "ride_suggestions",
        "rejected",
        tooOld([p], "auto: Google Maps could not find this place"),
      );
      continue;
    }
    const group = stopGroups.get(where.place.key) ?? {
      ...where,
      texts: [],
      votes: [],
    };
    group.texts.push(text!);
    group.votes.push(p);
    stopGroups.set(where.place.key, group);
  }
  for (const group of stopGroups.values()) {
    if (group.place.stopId) {
      close(
        "ride_suggestions",
        "approved",
        group.votes.map((v) => ({
          id: v.id,
          note: "auto: already in the app",
        })),
      );
      continue;
    }
    if (
      !enoughVoters(group.votes, AUTO_RULES.ridersForStop) ||
      !group.candidate
    ) {
      close(
        "ride_suggestions",
        "rejected",
        tooOld(group.votes, "auto: no other rider confirmed it in 90 days"),
      );
      continue;
    }
    const spot = spotOnLine(group.place, lines, shapeOf);
    if (!spot) {
      close(
        "ride_suggestions",
        "rejected",
        tooOld(group.votes, "auto: not on a line the app has"),
      );
      continue;
    }
    const stop = addStop(group.candidate, group.texts);
    const line = lines[spot.line];
    const newOrder = [
      ...line.stops.slice(0, spot.after + 1),
      stop.id,
      ...line.stops.slice(spot.after + 1),
    ];
    if (line.kind === "corridor") plan.corridors![line.index].stops = newOrder;
    else {
      // A two-stop ride becomes a line through the new stop, with the same name and vehicle.
      const ride = plan.rides[line.index];
      plan.corridors = [
        ...(plan.corridors ?? []),
        {
          mode: ride.mode,
          ...(ride.vehicle ? { vehicle: ride.vehicle } : {}),
          ...(ride.road ? { road: ride.road } : {}),
          stops: newOrder,
        },
      ];
      plan.rides.splice(line.index, 1);
    }
    changes.push(
      `New stop ${stop.name} on the line through ${newOrder.map((id) => stops.find((s) => s.id === id)?.name ?? id).join(" - ")}`,
    );
    close(
      "ride_suggestions",
      "approved",
      group.votes.map((v) => ({ id: v.id, note: "auto: added to the app" })),
    );
    // Lines changed, so later stops are matched against the new order.
    lines.splice(
      0,
      lines.length,
      ...(plan.corridors ?? []).map((c, index) => ({
        mode: c.mode,
        stops: c.stops,
        kind: "corridor" as const,
        index,
      })),
      ...plan.rides.map((r, index) => ({
        mode: r.mode,
        stops: [r.from, r.to],
        kind: "ride" as const,
        index,
      })),
    );
  }

  // Rides: three riders naming the same start, end and vehicle.
  type RideGroup = {
    from: { place: Place; candidate: PlaceCandidate | null };
    to: { place: Place; candidate: PlaceCandidate | null };
    mode: "bus" | "keke";
    vehicle?: string;
    fromTexts: string[];
    toTexts: string[];
    votes: (Pending & { fare: number | null })[];
  };
  const rideGroups = new Map<string, RideGroup>();
  for (const row of suggestionRows.filter((r) => r.kind === "ride")) {
    const p = pendingOf(row);
    if (!p) continue;
    const m = modeFor(str(row.vehicle, 20));
    if (!m) continue; // BRT, "other" or no vehicle: left for a person (npm run suggestions)
    const fromText = str(row.from_place, 80);
    const toText = str(row.to_place, 80);
    const from = await resolve(fromText);
    const to = await resolve(toText);
    if (!from || !to) {
      close(
        "ride_suggestions",
        "rejected",
        tooOld([p], "auto: Google Maps could not find a place"),
      );
      continue;
    }
    if (
      from.place.key === to.place.key ||
      distanceMeters(from.place, to.place) < 300
    ) {
      close("ride_suggestions", "rejected", [
        { id: p.id, note: "auto: start and end are the same place" },
      ]);
      continue;
    }
    const groupKey = `${from.place.key}>${to.place.key}>${m.mode}`;
    const group: RideGroup = rideGroups.get(groupKey) ?? {
      from,
      to,
      ...m,
      fromTexts: [],
      toTexts: [],
      votes: [],
    };
    group.fromTexts.push(fromText!);
    group.toTexts.push(toText!);
    const fare = typeof row.fare_naira === "number" ? row.fare_naira : null;
    group.votes.push({ ...p, fare });
    rideGroups.set(groupKey, group);
  }
  const agreedFares: { ids: string[]; fare: { min: number; max: number } }[] =
    [];
  for (const group of rideGroups.values()) {
    const { from, to, mode } = group;
    const known =
      from.place.stopId &&
      to.place.stopId &&
      segments.some(
        (s) =>
          s.mode === mode &&
          s.from_stop_id === from.place.stopId &&
          s.to_stop_id === to.place.stopId,
      );
    if (known) {
      close(
        "ride_suggestions",
        "approved",
        group.votes.map((v) => ({
          id: v.id,
          note: "auto: already in the app",
        })),
      );
      continue;
    }
    if (!enoughVoters(group.votes, AUTO_RULES.ridersForRide)) {
      close(
        "ride_suggestions",
        "rejected",
        tooOld(group.votes, "auto: no other rider confirmed it in 90 days"),
      );
      continue;
    }
    const there = await driveTime(key, from.place, to.place).catch(() => null);
    const back = await driveTime(key, to.place, from.place).catch(() => null);
    const drive = [there, back]
      .filter((d) => d !== null)
      .sort((a, b) => a.seconds - b.seconds)[0];
    if (!drive || drive.meters / 1000 > AUTO_RULES.maxRideKm[mode]) {
      close(
        "ride_suggestions",
        "rejected",
        group.votes.map((v) => ({
          id: v.id,
          note: "auto: too far for one ride by this vehicle",
        })),
      );
      continue;
    }
    const rule = fareForTrip(
      { km: drive.meters / 1000, minutes: rideMinutes(drive.seconds).min },
      FARE_RULES.inner,
    );
    const fare = suggestedRideFare(group.votes, rule);
    const fromStop = from.place.stopId
      ? stops.find((s) => s.id === from.place.stopId)!
      : addStop(from.candidate!, group.fromTexts);
    const toStop = to.place.stopId
      ? stops.find((s) => s.id === to.place.stopId)!
      : addStop(to.candidate!, group.toTexts);
    plan.rides.push({
      mode,
      ...(group.vehicle ? { vehicle: group.vehicle } : {}),
      from: fromStop.id,
      to: toStop.id,
    });
    const short = (id: string) => id.replace(/^stop_/, "");
    if (fare)
      agreedFares.push({
        ids: [
          `seg_${mode}_${short(fromStop.id)}_${short(toStop.id)}`,
          `seg_${mode}_${short(toStop.id)}_${short(fromStop.id)}`,
        ],
        fare,
      });
    changes.push(
      `New ${group.vehicle ?? mode} ride ${fromStop.name} - ${toStop.name}` +
        (fare
          ? `, N${fare.min}-${fare.max} from riders`
          : `, priced by the fare rule`),
    );
    close(
      "ride_suggestions",
      "approved",
      group.votes.map((v) => ({ id: v.id, note: "auto: added to the app" })),
    );
  }

  // ----- Shared trips -----
  // Riders who went a way the app does not know. Before supabase/trip_traces.sql is run there is
  // no table, and this part is skipped.
  let tripRows: Record<string, unknown>[] = [];
  try {
    tripRows = await getRows(
      config,
      "trip_traces",
      "select=*&status=eq.pending&order=created_at.asc&limit=5000",
    );
  } catch {
    console.log("No shared trips table yet: skipped.");
  }
  const stopIds = new Set(stops.map((s) => s.id));
  const tripVotes: TripVote[] = [];
  for (const row of tripRows) {
    const p = pendingOf(row);
    const passed = row.passed_stops;
    const minutes = row.passed_minutes;
    if (
      !p ||
      !Array.isArray(passed) ||
      !Array.isArray(minutes) ||
      passed.length !== minutes.length ||
      !passed.every((id) => typeof id === "string" && stopIds.has(id)) ||
      !minutes.every((m) => typeof m === "number")
    )
      continue;
    tripVotes.push({
      ...p,
      passed: passed as string[],
      minutes: minutes as number[],
      vehicle: str(row.vehicle, 20) ?? "other",
      paid: typeof row.paid_naira === "number" ? row.paid_naira : null,
    });
  }
  const rideKeys = new Set(
    segments
      .filter((s) => s.mode !== "walk")
      .map((s) => `${s.from_stop_id}>${s.to_stop_id}`),
  );
  for (const r of plan.rides) rideKeys.add(`${r.from}>${r.to}`);
  const trips = learnFromTrips(
    tripVotes,
    (from, to) => rideKeys.has(`${from}>${to}`),
    (id) => stops.find((s) => s.id === id),
    now,
  );
  close("trip_traces", "approved", trips.approve);
  close("trip_traces", "rejected", trips.reject);
  const nameOf = (id: string) => stops.find((s) => s.id === id)?.name ?? id;
  for (const way of trips.learned) {
    const extra = {
      ...(way.vehicle ? { vehicle: way.vehicle } : {}),
    };
    if (way.stops.length === 2)
      plan.rides.push({ mode: way.mode, ...extra, from: way.stops[0], to: way.stops[1] });
    else
      plan.corridors = [
        ...(plan.corridors ?? []),
        { mode: way.mode, ...extra, stops: way.stops },
      ];
    const short = (id: string) => id.replace(/^stop_/, "");
    const first = way.stops[0];
    const last = way.stops[way.stops.length - 1];
    if (way.fare)
      agreedFares.push({
        ids: [
          `seg_${way.mode}_${short(first)}_${short(last)}`,
          `seg_${way.mode}_${short(last)}_${short(first)}`,
        ],
        fare: way.fare,
      });
    changes.push(
      `New ${way.vehicle ?? way.mode} way ${way.stops.map(nameOf).join(" - ")}, taken by ${way.riders} riders` +
        (way.fare ? `, N${way.fare.min}-${way.fare.max} from riders` : `, priced by the fare rule`),
    );
  }

  // ----- Saving -----
  const approved = decisions.filter((d) => d.status === "approved").length;
  console.log(
    `${decisions.length} decision(s): ${approved} approved, ${decisions.length - approved} rejected.`,
  );
  for (const line of changes) console.log(`  ${line}`);
  if (dryRun) {
    console.log("Dry run: nothing was changed.");
    return 0;
  }

  const planChanged = changes.some((c) => c.startsWith("New "));
  writeJson(dataPath("stops"), stops);
  writeJson(dataPath("segments"), segments);
  if (planChanged) {
    writeFileSync(planPath, planText(plan));
    const tsx = join(root, "node_modules/tsx/dist/cli.mjs");
    for (const script of ["scripts/price-rides.ts"]) {
      const run = spawnSync(process.execPath, [tsx, script], {
        cwd: root,
        stdio: "inherit",
      });
      if (run.status !== 0)
        throw new Error(`${script} failed, so nothing more was done.`);
    }
    // Riders' agreed fares replace the rule's estimate for their new rides, both ways.
    segments = readJson<Segment[]>(dataPath("segments"));
    for (const { ids, fare } of agreedFares)
      for (const segment of segments.filter((s) => ids.includes(s.id)))
        Object.assign(segment, {
          fare_min: fare.min,
          fare_max: fare.max,
          fare_type: fare.min === fare.max ? "fixed" : "range",
          source: "user_report",
          confidence: "medium",
          verified_at: today,
        });
    writeJson(dataPath("segments"), segments);
    const shapesRun = spawnSync(
      process.execPath,
      [tsx, "scripts/road-shapes.ts"],
      { cwd: root, stdio: "inherit" },
    );
    if (shapesRun.status !== 0)
      throw new Error("road-shapes failed, so nothing more was done.");
  }

  const { problems } = checkNetwork(
    {
      stops: readJson<Stop[]>(dataPath("stops")),
      routes: readJson<Route[]>(dataPath("routes")),
      route_stops: readJson<RouteStop[]>(dataPath("route-stops")),
      segments: readJson<Segment[]>(dataPath("segments")),
    },
    { today },
  );
  if (problems.length > 0) {
    for (const problem of problems.slice(0, 10)) console.error(` - ${problem}`);
    throw new Error(
      "The changed data has problems, so it must not be published.",
    );
  }
  writeJson(decisionsPath, decisions);
  console.log(
    "Saved. Publish the data, then run: npm run auto-review -- --mark",
  );
  return 0;
}

// The rides list as it is kept by hand: one ride per line (a long one spread over several lines),
// each line of a corridor's stops on its own.
function planText(plan: Plan): string {
  const oneLine = (value: object) =>
    JSON.stringify(value)
      .replace(/^\{/, "{ ")
      .replace(/\}$/, " }")
      .replace(/":/g, "\": ")
      .replace(/,"/g, ", \"");
  const ride = (r: object) => {
    const line = `    ${oneLine(r)}`;
    return line.length + 1 <= 90 ? line : `    ${JSON.stringify(r, null, 2).replace(/\n/g, "\n    ")}`;
  };
  return [
    "{",
    `  "note": ${JSON.stringify(plan.note ?? "")},`,
    `  "rides": [\n${plan.rides.map(ride).join(",\n")}\n  ],`,
    `  "corridors": ${JSON.stringify(plan.corridors ?? [], null, 2).replace(/\n/g, "\n  ")}`,
    "}",
    "",
  ].join("\n");
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const config = loadConfig();
  if (args.includes("--mark")) return mark(config);
  return review(config, args.includes("--dry-run"));
}

// exitCode, not process.exit(): on Windows, exiting while a network request is closing crashes Node.
main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Auto-review failed.",
    );
    process.exitCode = 1;
  },
);
