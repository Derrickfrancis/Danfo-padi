// The fare rules for rides we have not surveyed yet, set from prices riders gave us. There are two,
// because a kilometre on the expressway costs about half what it costs on the inner roads:
//
// Expressway (Oshodi - Iyana Isolo - Cele - Ijesha - Mile 2, Apapa-Oshodi expressway):
//   - a short ride, 3 to 5 minutes (up to about 2 km), costs ₦200, and nothing costs less;
//   - Iyana Isolo to Cele (4.6 km by road) and to Oshodi (5.2 km) cost ₦300;
//   - Iyana Isolo to Mile 2 (11.5 km) costs ₦400 to ₦500;
//   - Oshodi to Mile 2 (16.6 km) costs ₦700 to ₦800.
//
// Inner roads (Isolo, Ejigbo, Jakande Gate, Cele-Egbe, Ikotun, and every keke ride):
//   - Jakande Gate to Ejigbo (3.1 km) ₦200 and to Cele-Egbe (3.7 km) ₦200 to ₦400;
//   - Ejigbo to Isolo market (5.5 km) ₦400 to ₦500, Isolo market to Cele-Egbe (5.8 km) ₦500 to ₦600;
//   - Isolo market to Ikotun (8.0 km) ₦500 to ₦600 and College bus stop to Ikotun (7.9 km) ₦700 to
//     ₦800, so ₦650 in the middle at 8 km.
//
// Distance, not minutes, is what the fare follows: the expressway to Mile 2 is fast, so a long ride
// there takes few minutes. Between the points the fare grows in a straight line with the kilometres,
// and past the last one it keeps the last slope. Fares are rounded to ₦50, because that is how
// riders pay, and from about ₦400 up they are shown as a ₦100 range. Change the numbers and run
// "npm run price-rides" to reprice every rule-priced ride.

const SHARED = {
  minFare: 200,
  shortRideMinutes: 5, // a ride this short costs the minimum, however far Google says it is
  rangeFrom: 375, // from this fare up, show a range of ₦50 either side
  rangeSpread: 50,
  roundTo: 50,
} as const;

export const FARE_RULES = {
  expressway: {
    ...SHARED,
    points: [
      { km: 2, fare: 200 }, // the longest a 5-minute ride usually goes
      { km: 4.9, fare: 300 }, // Iyana Isolo to Cele (4.6 km) and to Oshodi (5.2 km), both ₦300
      { km: 11.5, fare: 450 }, // Iyana Isolo to Mile 2, ₦400 to ₦500
      { km: 16.6, fare: 750 }, // Oshodi to Mile 2, ₦700 to ₦800
    ],
  },
  inner: {
    ...SHARED,
    points: [
      { km: 2.5, fare: 200 }, // short hops, such as Jakande Gate to Isolo market
      { km: 4, fare: 300 }, // Jakande Gate to Cele-Egbe (3.7 km), ₦200 to ₦400
      { km: 6, fare: 500 }, // Ejigbo to Isolo market (5.5 km) and Isolo market to Cele-Egbe (5.8 km)
      { km: 8, fare: 650 }, // Isolo market (₦500-600) and College bus stop (₦700-800) to Ikotun
    ],
  },
} as const;

export type RoadKind = keyof typeof FARE_RULES;

// The inner-road rule is the default: most roads are not the expressway.
export const FARE_RULE = FARE_RULES.inner;

type Rule = {
  minFare: number;
  shortRideMinutes: number;
  points: readonly { km: number; fare: number }[];
  rangeFrom: number;
  rangeSpread: number;
  roundTo: number;
};

// The fare before rounding, by straight lines between the points.
function rawFare(km: number, rule: Rule): number {
  const pts = rule.points;
  if (km <= pts[0].km) return rule.minFare;
  for (let i = 1; i < pts.length; i += 1) {
    if (km <= pts[i].km) {
      const a = pts[i - 1];
      const b = pts[i];
      return a.fare + ((km - a.km) * (b.fare - a.fare)) / (b.km - a.km);
    }
  }
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  return b.fare + ((km - b.km) * (b.fare - a.fare)) / (b.km - a.km);
}

// The lowest and highest fare for a ride of this distance and time.
export function fareForTrip(
  trip: { km: number; minutes: number },
  rule: Rule = FARE_RULE,
): { min: number; max: number } {
  const round = (n: number) =>
    Math.max(rule.minFare, Math.round(n / rule.roundTo) * rule.roundTo);
  if (
    !Number.isFinite(trip.km) ||
    !Number.isFinite(trip.minutes) ||
    trip.minutes <= rule.shortRideMinutes
  )
    return { min: rule.minFare, max: rule.minFare };
  const raw = Math.max(rule.minFare, rawFare(trip.km, rule));
  if (raw < rule.rangeFrom) return { min: round(raw), max: round(raw) };
  return { min: round(raw - rule.rangeSpread), max: round(raw + rule.rangeSpread) };
}

// Google's drive time is for an empty road. Traffic, stops to pick people up and waiting for the
// vehicle to fill make the real ride longer, so the longest time we show is half as long again.
export function rideMinutes(googleSeconds: number): {
  min: number;
  max: number;
} {
  const min = Math.max(1, Math.round(googleSeconds / 60));
  return { min, max: Math.max(min + 2, Math.round(min * 1.5)) };
}
