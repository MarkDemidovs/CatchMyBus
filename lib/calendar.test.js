import assert from "node:assert/strict";
import test from "node:test";
import {
  applyCalendarExceptions,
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

test("rejects invalid service dates", async () => {
  await assert.rejects(getServicesForWeekday("tuesday", "2026-02-30"), {
    name: "RangeError",
  });
});

test("adds and removes services using calendar date exceptions per feed", () => {
  assert.deepEqual(
    applyCalendarExceptions(
      [
        { feed: "bus", service_id: "regular" },
        { feed: "train", service_id: "regular" },
      ],
      [
        { feed: "bus", service_id: "regular", exception_type: 2 },
        { feed: "bus", service_id: "special", exception_type: 1 },
      ]
    ),
    [
      { feed: "bus", service_id: "special" },
      { feed: "train", service_id: "regular" },
    ]
  );
});

test("rejects unsupported calendar exception types", () => {
  assert.throws(
    () =>
      applyCalendarExceptions([], [
        { feed: "bus", service_id: "invalid", exception_type: 3 },
      ]),
    /Unsupported calendar exception_type/
  );
});
