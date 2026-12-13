import assert from "node:assert/strict";
import test from "node:test";
import { buildWeekdayServicesQuery } from "./calendar.js";

test("builds a per-feed service query for the requested weekday", () => {
  assert.equal(
    buildWeekdayServicesQuery("tuesday"),
    `SELECT feed, service_id
FROM calendar
WHERE tuesday = TRUE
ORDER BY feed, service_id`
  );
});

test("rejects values that are not weekday column names", () => {
  assert.throws(() => buildWeekdayServicesQuery("tuesday; DROP TABLE calendar"), {
    name: "RangeError",
  });
});
