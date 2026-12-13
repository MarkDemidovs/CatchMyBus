import assert from "node:assert/strict";
import test from "node:test";
import { earliestAtStop, rigaClock } from "./startTime.js";

test("rigaClock converts UTC to Riga time in winter (UTC+2)", () => {
  assert.deepEqual(rigaClock(new Date("2026-12-11T05:30:00Z")), {
    date: "2026-12-11",
    sec: 7 * 3600 + 30 * 60,
  });
});

test("rigaClock converts UTC to Riga time in summer (UTC+3)", () => {
  assert.deepEqual(rigaClock(new Date("2026-07-01T05:30:00Z")), {
    date: "2026-07-01",
    sec: 8 * 3600 + 30 * 60,
  });
});

test("rigaClock uses Riga's date, not UTC's, just after midnight", () => {
  assert.equal(rigaClock(new Date("2026-12-10T22:30:00Z")).date, "2026-12-11");
});

test("earliestAtStop adds the minutes it takes to get to the stop", () => {
  assert.deepEqual(earliestAtStop(new Date("2026-12-11T05:30:00Z"), 12), {
    date: "2026-12-11",
    sec: 7 * 3600 + 42 * 60,
  });
});

test("earliestAtStop rejects negative or missing minutes", () => {
  assert.throws(() => earliestAtStop(new Date(), -5), { name: "RangeError" });
  assert.throws(() => earliestAtStop(new Date(), Number.NaN), { name: "RangeError" });
});
