import assert from "node:assert/strict";
import test from "node:test";
import { buildConnectionsQuery } from "./connections.js";

test("pairs each stop with the next stop of the same trip on the same service day", () => {
  const query = buildConnectionsQuery("2026-12-11");

  assert.match(query, /LEAD\(st\.stop_id\) OVER w/);
  assert.match(query, /PARTITION BY st\.feed, st\.trip_id, sd\.shift ORDER BY st\.stop_sequence/);
});

test("drops hops from a stop to itself (the train feed repeats stops)", () => {
  assert.match(buildConnectionsQuery("2026-12-11"), /to_stop <> from_stop/);
});

test("returns connections in departure order, as the scan needs", () => {
  assert.match(buildConnectionsQuery("2026-12-11"), /ORDER BY dep, arr$/);
});
