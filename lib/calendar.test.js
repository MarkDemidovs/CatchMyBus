import assert from "node:assert/strict";
import test from "node:test";
import { buildServicesForDateQuery } from "./calendar.js";

test("builds one date query with calendar bounds and exception overrides", () => {
  const query = buildServicesForDateQuery("2026-12-15");

  assert.match(query, /c\.tuesday = TRUE/);
  assert.match(query, /c\.start_date <= \$1::date/);
  assert.match(query, /c\.end_date >= \$1::date/);
  assert.match(query, /e\.exception_type = 2/);
  assert.match(query, /WHERE exception_type = 1/);
  assert.match(query, /UNION/);
});

test("uses the requested date's weekday column", () => {
  assert.match(buildServicesForDateQuery("2026-12-15"), /c\.tuesday = TRUE/);
  assert.match(buildServicesForDateQuery("2026-12-13"), /c\.sunday = TRUE/);
});

test("rejects invalid service dates", () => {
  assert.throws(() => buildServicesForDateQuery("2026-02-30"), {
    name: "RangeError",
  });
});

test("can use a different date placeholder", () => {
  const query = buildServicesForDateQuery("2026-12-15", "$2");

  assert.match(query, /WHERE date = \$2::date/);
  assert.doesNotMatch(query, /\$1/);
});
