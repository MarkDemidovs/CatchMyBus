import assert from "node:assert/strict";
import test from "node:test";
import { formatClock, parseClock, previousDate } from "./time.js";

test("previousDate steps back one day across month and year ends", () => {
  assert.equal(previousDate("2026-12-15"), "2026-12-14");
  assert.equal(previousDate("2027-03-01"), "2027-02-28");
  assert.equal(previousDate("2027-01-01"), "2026-12-31");
});

test("parseClock turns HH:MM and HH:MM:SS into seconds after midnight", () => {
  assert.equal(parseClock("07:53"), 28380);
  assert.equal(parseClock("7:53"), 28380);
  assert.equal(parseClock("24:11:00"), 87060);
});

test("parseClock rejects text that is not a time", () => {
  assert.throws(() => parseClock("7.53"), { name: "RangeError" });
  assert.throws(() => parseClock("07:75"), { name: "RangeError" });
});

test("formatClock shows times past midnight as the next day", () => {
  assert.equal(formatClock(28380), "07:53");
  assert.equal(formatClock(87060), "00:11 (+1)");
});
