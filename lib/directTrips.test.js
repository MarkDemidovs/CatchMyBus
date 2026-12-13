import assert from "node:assert/strict";
import test from "node:test";
import { buildDirectTripsQuery } from "./directTrips.js";

test("joins stop_times to itself with the end stop later in the trip", () => {
  const query = buildDirectTripsQuery("2026-12-11");

  assert.match(query, /JOIN stop_times b/);
  assert.match(query, /b\.stop_sequence > a\.stop_sequence/);
});

test("checks today's and yesterday's services so trips past 24:00 are found", () => {
  const query = buildDirectTripsQuery("2026-12-11");

  assert.match(query, /c\.friday = TRUE/);
  assert.match(query, /c\.thursday = TRUE/);
  assert.match(query, /a\.departure_sec - sd\.shift >= \$6/);
});

test("removes duplicate rows caused by stops listed twice in a row", () => {
  assert.match(buildDirectTripsQuery("2026-12-11"), /SELECT DISTINCT/);
});
