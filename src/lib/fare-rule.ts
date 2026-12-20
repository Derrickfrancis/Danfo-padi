// The fare rule for rides we have not surveyed yet. It is set from prices riders gave us:
//
//   - a short ride, 3 to 5 minutes (up to about 2 km), costs ₦200, and nothing costs less;
//   - Iyana Isolo to Cele (4.6 km by road) costs ₦300;
//   - Iyana Isolo to Oshodi (5.2 km) costs ₦300;
//   - Iyana Isolo to Mile 2 (11.5 km) costs ₦400 to ₦500.
//
// Distance, not minutes, is what the fare follows: the expressway to Mile 2 is fast, so a long ride
// there takes few minutes. Between the points below the fare grows in a straight line with the
// kilometres, and past the last one it keeps the last slope (about ₦23 a km). Fares are rounded to
// ₦50, because that is how riders pay, and from about ₦400 up they are shown as a ₦100 range, as the
// Mile 2 price is. Change the numbers and run "npm run price-rides" to reprice every rule-priced ride.

export const FARE_RULE = {
  minFare: 200,
  shortRideMinutes: 5, // a ride this short costs the minimum, however far Google says it is
  points: [
    { km: 2, fare: 200 }, // the longest a 5-minute ride usually goes
    { km: 4.9, fare: 300 }, // Iyana Isolo to Cele (4.6 km) and to Oshodi (5.2 km), both ₦300
    { km: 11.5, fare: 450 }, // Iyana Isolo to Mile 2, ₦400 to ₦500
  ],
  rangeFrom: 375, // from this fare up, show a range of ₦50 either side
  rangeSpread: 50,
  roundTo: 50,
} as const;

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
