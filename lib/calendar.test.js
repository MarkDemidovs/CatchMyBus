import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWeekdayServicesQuery,
  getServicesForWeekday,
} from "./calendar.js";

test("builds a per-feed service query bounded by the service date", () => {
  assert.equal(
    buildWeekdayServicesQuery("tuesday"),
    `SELECT feed, service_id
FROM calendar
WHERE tuesday = TRUE
  AND start_date <= $1::date
  AND end_date >= $1::date
ORDER BY feed, service_id`
  );
});

test("rejects values that are not weekday column names", () => {
  assert.throws(() => buildWeekdayServicesQuery("tuesday; DROP TABLE calendar"), {
    name: "RangeError",
  });
});

test("rejects invalid service dates", () => {
  assert.throws(() => getServicesForWeekday("tuesday", "2026-02-30"), {
    name: "RangeError",
  });
});
