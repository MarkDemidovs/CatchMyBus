import assert from "node:assert/strict";
import test from "node:test";
import { roundTripStatus } from "./roundTrip.js";

const t = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 3600 + m * 60;
};

const there = [{ depart: t("07:15"), arrive: t("08:49") }];
const lastHome = { depart: t("19:26"), arrive: t("21:30") };

function status(overrides) {
  return roundTripStatus({
    there,
    back: [{ depart: t("17:05"), arrive: t("18:40") }],
    lastHome,
    date: "2026-12-11",
    returnDate: "2026-12-11",
    returnAfterSec: t("17:00"),
    ...overrides,
  });
}

test("works: a journey home leaves soon after the chosen time", () => {
  assert.deepEqual(status({}), { status: "works" });
});

test("wait: the next journey home is more than 15 minutes away", () => {
  assert.deepEqual(status({ back: [{ depart: t("17:45"), arrive: t("19:20") }] }), {
    status: "wait",
    waitMin: 45,
  });
});

test("too late: the chosen time is after the last connection home", () => {
  assert.deepEqual(status({ returnAfterSec: t("23:00"), back: [] }), {
    status: "too_late",
    lastHomeDepartSec: t("19:26"),
  });
});

test("too late: there is no way home at all that day", () => {
  assert.deepEqual(status({ back: [], lastHome: null }), {
    status: "too_late",
    lastHomeDepartSec: null,
  });
});

test("no time there: you would arrive after you want to leave", () => {
  assert.deepEqual(status({ returnAfterSec: t("08:30") }), {
    status: "no_time_there",
    arriveSec: t("08:49"),
  });
});

test("arriving late is fine when going back on a later day", () => {
  assert.deepEqual(
    status({ returnAfterSec: t("08:30"), returnDate: "2026-12-12", back: [{ depart: t("08:35"), arrive: t("10:00") }] }),
    { status: "works" }
  );
});

test("no journey there at all", () => {
  assert.deepEqual(status({ there: [] }), { status: "no_journey_there" });
});
