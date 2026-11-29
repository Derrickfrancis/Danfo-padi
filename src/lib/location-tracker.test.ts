import { describe, expect, it } from "vitest";
import {
  createLocationTracker,
  describeDistance,
  hasReached,
  readFix,
  type TrackerState,
} from "./location-tracker";

// A pretend phone location tool that lets a test send positions and errors by hand.
function makeGeolocation() {
  let onFix: ((position: unknown) => void) | undefined;
  let onError: ((error: { code: number }) => void) | undefined;
  const watching = new Set<number>();
  let nextId = 1;
  let watchCalls = 0;

  const api = {
    watchPosition(
      success: (position: unknown) => void,
      error?: ((error: { code: number }) => void) | null,
    ) {
      watchCalls += 1;
      onFix = success;
      onError = error ?? undefined;
      const id = nextId++;
      watching.add(id);
      return id;
    },
    clearWatch(id: number) {
      watching.delete(id);
    },
  } as unknown as Pick<Geolocation, "watchPosition" | "clearWatch">;

  return {
    api,
    watching,
    watchCalls: () => watchCalls,
    send: (lat: number, lng: number, accuracy = 15) =>
      onFix?.({ coords: { latitude: lat, longitude: lng, accuracy } }),
    fail: (code: number) => onError?.({ code }),
  };
}

const mushin = { lat: 6.534, lng: 3.352 };

describe("readFix", () => {
  it("accepts a real position in Lagos", () => {
    expect(
      readFix({ coords: { latitude: 6.534, longitude: 3.352, accuracy: 12 } }),
    ).toEqual({
      lat: 6.534,
      lng: 3.352,
      accuracy: 12,
    });
  });

  it("throws away anything that is not a real number, is outside Lagos, or has an impossible accuracy", () => {
    const bad = [
      { latitude: Number.NaN, longitude: 3.352, accuracy: 10 },
      { latitude: 6.534, longitude: Number.POSITIVE_INFINITY, accuracy: 10 },
      { latitude: 51.5, longitude: -0.12, accuracy: 10 },
      { latitude: 6.534, longitude: 3.352, accuracy: -1 },
      { latitude: 6.534, longitude: 3.352, accuracy: Number.NaN },
    ];
    for (const coords of bad) expect(readFix({ coords })).toBeNull();
  });
});

describe("hasReached and describeDistance", () => {
  it("counts as reached only when close and the position is good enough to believe", () => {
    expect(hasReached({ ...mushin, accuracy: 20 }, mushin)).toBe(true);
    expect(hasReached({ lat: 6.5345, lng: 3.352, accuracy: 20 }, mushin)).toBe(
      true,
    ); // about 55 m away
    expect(hasReached({ lat: 6.536, lng: 3.352, accuracy: 20 }, mushin)).toBe(
      false,
    ); // about 220 m away
    expect(hasReached({ ...mushin, accuracy: 400 }, mushin)).toBe(false); // right place, but a poor fix
  });

  it("rounds distances, because GPS is not that exact", () => {
    expect(describeDistance(42, "Mushin", false)).toBe("About 40 m to Mushin");
    expect(describeDistance(3, "Mushin", false)).toBe("About 10 m to Mushin");
    expect(describeDistance(640, "Mushin", false)).toBe(
      "About 650 m to Mushin",
    );
    expect(describeDistance(1230, "Mushin", false)).toBe(
      "About 1.2 km to Mushin",
    );
    expect(describeDistance(20, "Mushin", true)).toBe(
      "You look to be at Mushin",
    );
  });
});

describe("createLocationTracker", () => {
  function setup() {
    const fake = makeGeolocation();
    const states: TrackerState[] = [];
    const tracker = createLocationTracker(fake.api, (state) =>
      states.push(state),
    );
    return { fake, states, tracker };
  }

  it("does nothing until asked, then looks for a position, then follows it", () => {
    const { fake, states, tracker } = setup();
    expect(fake.watchCalls()).toBe(0);
    expect(tracker.getState()).toEqual({ status: "off", fix: null });

    tracker.start();
    expect(tracker.getState().status).toBe("searching");

    fake.send(6.534, 3.352, 18);
    expect(tracker.getState()).toEqual({
      status: "tracking",
      fix: { lat: 6.534, lng: 3.352, accuracy: 18 },
    });
    expect(states.map((state) => state.status)).toEqual([
      "searching",
      "tracking",
    ]);
  });

  it("asks the phone to follow only once, however many times it is started", () => {
    const { fake, tracker } = setup();
    tracker.start();
    tracker.start();
    expect(fake.watchCalls()).toBe(1);
  });

  it("ignores positions that are not usable, and keeps looking", () => {
    const { fake, tracker } = setup();
    tracker.start();
    fake.send(51.5, -0.12); // not Lagos
    fake.send(Number.NaN, 3.35);
    expect(tracker.getState().status).toBe("searching");
  });

  it("reports a refusal or a missing position, and stops following", () => {
    const denied = setup();
    denied.tracker.start();
    denied.fake.fail(1);
    expect(denied.tracker.getState()).toEqual({ status: "denied", fix: null });
    expect(denied.fake.watching.size).toBe(0);

    const missing = setup();
    missing.tracker.start();
    missing.fake.fail(2);
    expect(missing.tracker.getState().status).toBe("unavailable");
    expect(missing.fake.watching.size).toBe(0);
  });

  it("keeps waiting after a timeout, which is normal indoors", () => {
    const { fake, tracker } = setup();
    tracker.start();
    fake.fail(3);
    expect(tracker.getState().status).toBe("searching");
    expect(fake.watching.size).toBe(1);
  });

  it("forgets the position when stopped, and stops following", () => {
    const { fake, tracker } = setup();
    tracker.start();
    fake.send(6.534, 3.352);
    tracker.stop();
    expect(tracker.getState()).toEqual({ status: "off", fix: null });
    expect(fake.watching.size).toBe(0);
  });

  it("stops following quietly when the screen is closed", () => {
    const { fake, states, tracker } = setup();
    tracker.start();
    const before = states.length;
    tracker.dispose();
    expect(fake.watching.size).toBe(0);
    expect(states.length).toBe(before);
  });

  it("says so at once when the phone has no location tool at all", () => {
    const states: TrackerState[] = [];
    const tracker = createLocationTracker(undefined, (state) =>
      states.push(state),
    );
    tracker.start();
    expect(states).toEqual([{ status: "unavailable", fix: null }]);
  });
});
