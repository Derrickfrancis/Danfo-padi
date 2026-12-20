// The fare rule for rides we have not surveyed yet. It is set from two prices we know:
//
//   - a ride of about 5 minutes costs ₦200, and nothing costs less;
//   - Iyana Isolo to Oshodi costs ₦300, and Google times that drive at about 16 minutes.
//
// Between and beyond those, the fare grows in a straight line with the minutes, about ₦9 a minute,
// and is rounded to the nearest ₦50 because that is how riders pay. Change the numbers below and
// run "npm run price-rides" again to reprice every ride that uses this rule.

export const FARE_RULE = {
  baseMinutes: 5,
  baseFare: 200,
  anchorMinutes: 16, // Iyana Isolo to Oshodi, by Google drive time
  anchorFare: 300,
  roundTo: 50,
} as const;

export function fareForMinutes(minutes: number, rule = FARE_RULE): number {
  if (!Number.isFinite(minutes) || minutes <= rule.baseMinutes)
    return rule.baseFare;
  const perMinute =
    (rule.anchorFare - rule.baseFare) / (rule.anchorMinutes - rule.baseMinutes);
  const raw = rule.baseFare + (minutes - rule.baseMinutes) * perMinute;
  return Math.round(raw / rule.roundTo) * rule.roundTo;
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
