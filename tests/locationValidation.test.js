import test from "node:test";
import assert from "node:assert/strict";
import { checkinErrorMessage, geolocationErrorMessage, MAX_LOCATION_ACCURACY_METERS, normalizeBrowserLocation } from "../src/components/checkin/locationValidation.js";

test("browser GPS accuracy is retained as a numeric value in meters", () => {
  const now = Date.parse("2026-10-28T04:00:00.000Z");
  const result = normalizeBrowserLocation({ latitude: 13.08, longitude: 80.27, accuracy: 35.4 }, now - 1000, now);
  assert.deepEqual(result, {
    latitude: 13.08,
    longitude: 80.27,
    accuracyMeters: 35.4,
    capturedAt: new Date(now - 1000).toISOString()
  });
});

test("location capture rejects malformed accuracy and stale timestamps", () => {
  const now = Date.now();
  for (const accuracy of [undefined, null, "45", Number.NaN, Number.POSITIVE_INFINITY, -1, MAX_LOCATION_ACCURACY_METERS + 1]) {
    assert.throws(() => normalizeBrowserLocation({ latitude: 1, longitude: 2, accuracy }, now, now), { code: "LOCATION_ACCURACY_INVALID" });
  }
  assert.throws(() => normalizeBrowserLocation({ latitude: 1, longitude: 2, accuracy: 10 }, now - 10 * 60 * 1000 - 1, now), { code: "LOCATION_STALE" });
});

test("location capture rejects invalid coordinates", () => {
  const now = Date.now();
  assert.throws(() => normalizeBrowserLocation({ latitude: 91, longitude: 2, accuracy: 10 }, now, now), { code: "INVALID_LOCATION_LATITUDE" });
  assert.throws(() => normalizeBrowserLocation({ latitude: 1, longitude: -181, accuracy: 10 }, now, now), { code: "INVALID_LOCATION_LONGITUDE" });
});

test("permission, timeout, and accuracy failures give actionable check-in messages", () => {
  assert.match(geolocationErrorMessage({ code: 1 }), /permission was denied/i);
  assert.match(geolocationErrorMessage({ code: 3 }), /timed out/i);
  assert.match(checkinErrorMessage({ code: "LOCATION_ACCURACY_INVALID" }), /10,000 meters/i);
});
