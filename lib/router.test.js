import assert from "node:assert/strict";
import test from "node:test";
import {
  earliestArrival,
  latestDeparture,
  mergeWalks,
  rebuildJourney,
  rebuildJourneyForward,
} from "./router.js";

const t = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 3600 + m * 60;
};

const connections = [
  { trip: "T1", from: "A", to: "B", dep: t("08:00"), arr: t("08:30") },
  { trip: "T3", from: "A", to: "D", dep: t("08:10"), arr: t("09:30") },
  { trip: "T1", from: "B", to: "C", dep: t("08:30"), arr: t("09:00") },
  { trip: "T4", from: "E", to: "F", dep: t("08:38"), arr: t("09:00") },
  { trip: "T2", from: "B", to: "D", dep: t("08:40"), arr: t("09:10") },
];

const neighbours = new Map([
  ["B", ["E"]],
  ["E", ["B"]],
]);

const fiveMin = 5 * 60;

function plan(target, bufferSec, startSec = t("07:50")) {
  const result = earliestArrival({ connections, neighbours, start: "A", startSec, bufferSec });
  return { arrival: result.arrival.get(target), legs: rebuildJourney({ connections, how: result.how }, target) };
}

test("changes trips when the change buffer allows it", () => {
  const { arrival, legs } = plan("D", fiveMin);

  assert.equal(arrival, t("09:10"));
  assert.deepEqual(
    legs.map((leg) => [leg.trip, leg.from, leg.to]),
    [
      ["T1", "A", "B"],
      ["T2", "B", "D"],
    ]
  );
});

test("misses the change when the buffer is too long, and takes the direct trip", () => {
  const { arrival, legs } = plan("D", 15 * 60);

  assert.equal(arrival, t("09:30"));
  assert.deepEqual(legs.map((leg) => leg.trip), ["T3"]);
});

test("stays on the same trip without needing a change buffer", () => {
  const { arrival, legs } = plan("C", 60 * 60);

  assert.equal(arrival, t("09:00"));
  assert.deepEqual(legs, [
    { kind: "ride", trip: "T1", from: "A", to: "C", dep: t("08:00"), arr: t("09:00") },
  ]);
});

test("walks to a neighbouring stop to change", () => {
  const { arrival, legs } = plan("F", fiveMin);

  assert.equal(arrival, t("09:00"));
  assert.deepEqual(
    legs.map((leg) => [leg.kind, leg.from, leg.to]),
    [
      ["ride", "A", "B"],
      ["walk", "B", "E"],
      ["ride", "E", "F"],
    ]
  );
});

test("ignores connections that leave before the start time", () => {
  const { arrival, legs } = plan("D", fiveMin, t("08:05"));

  assert.equal(arrival, t("09:30"));
  assert.deepEqual(legs.map((leg) => leg.trip), ["T3"]);
});

test("returns no journey when the target can't be reached", () => {
  assert.equal(plan("D", fiveMin, t("09:00")).legs, null);
});

function latest(deadline, bufferSec = fiveMin) {
  const result = latestDeparture({
    connections,
    neighbours,
    origin: "A",
    target: "D",
    deadlineSec: t(deadline),
    bufferSec,
  });
  return {
    leave: result.latestReady.get("A"),
    legs: rebuildJourneyForward({ connections, then: result.then }, "A"),
  };
}

test("reverse: latest departure that still arrives by the deadline", () => {
  const { leave, legs } = latest("09:15");

  assert.equal(leave, t("08:00"));
  assert.deepEqual(legs.map((leg) => leg.trip), ["T1", "T2"]);
});

test("reverse: a later deadline allows a later departure", () => {
  const { leave, legs } = latest("09:40");

  assert.equal(leave, t("08:10"));
  assert.deepEqual(legs.map((leg) => leg.trip), ["T3"]);
});

test("reverse: no way to make the deadline", () => {
  const { leave, legs } = latest("09:00");

  assert.equal(leave, undefined);
  assert.equal(legs, null);
});

test("reverse: gets off where the fewest rides are left, not riding on and coming back", () => {
  const loop = [
    { trip: "T5", from: "X", to: "Y", dep: t("08:00"), arr: t("08:20") },
    { trip: "T5", from: "Y", to: "Z", dep: t("08:20"), arr: t("08:40") },
    { trip: "T7", from: "Z", to: "Y", dep: t("08:45"), arr: t("08:55") },
    { trip: "T6", from: "Y", to: "W", dep: t("09:00"), arr: t("09:30") },
  ];
  const result = latestDeparture({
    connections: loop,
    origin: "X",
    target: "W",
    deadlineSec: t("09:30"),
    bufferSec: fiveMin,
  });
  const legs = rebuildJourneyForward({ connections: loop, then: result.then }, "X");

  assert.deepEqual(
    legs.map((leg) => [leg.trip, leg.from, leg.to]),
    [
      ["T5", "X", "Y"],
      ["T6", "Y", "W"],
    ]
  );
});

test("reverse: doesn't get off early if that needs more rides afterwards", () => {
  const branches = [
    { trip: "T8", from: "X", to: "P", dep: t("08:00"), arr: t("08:10") },
    { trip: "T8", from: "P", to: "Q", dep: t("08:10"), arr: t("08:30") },
    { trip: "T9", from: "P", to: "R", dep: t("08:40"), arr: t("08:50") },
    { trip: "T11", from: "Q", to: "W", dep: t("08:40"), arr: t("09:20") },
    { trip: "T10", from: "R", to: "W", dep: t("08:55"), arr: t("09:20") },
  ];
  const result = latestDeparture({
    connections: branches,
    origin: "X",
    target: "W",
    deadlineSec: t("09:20"),
    bufferSec: fiveMin,
  });
  const legs = rebuildJourneyForward({ connections: branches, then: result.then }, "X");

  assert.deepEqual(
    legs.map((leg) => [leg.trip, leg.from, leg.to]),
    [
      ["T8", "X", "Q"],
      ["T11", "Q", "W"],
    ]
  );
});

const chain = {
  connections: [{ trip: "T12", from: "C", to: "D", dep: t("08:20"), arr: t("08:40") }],
  neighbours: new Map([
    ["A", ["B"]],
    ["B", ["A", "C"]],
    ["C", ["B"]],
  ]),
};

test("walks can chain through a stop in between", () => {
  const result = earliestArrival({ ...chain, start: "A", startSec: t("08:00"), bufferSec: fiveMin });
  const legs = rebuildJourney({ connections: chain.connections, how: result.how }, "D");

  assert.equal(result.arrival.get("D"), t("08:40"));
  assert.deepEqual(
    legs.map((leg) => [leg.kind, leg.from, leg.to]),
    [
      ["walk", "A", "B"],
      ["walk", "B", "C"],
      ["ride", "C", "D"],
    ]
  );
});

test("reverse: walks can chain through a stop in between", () => {
  const result = latestDeparture({
    ...chain,
    origin: "A",
    target: "D",
    deadlineSec: t("08:40"),
    bufferSec: fiveMin,
  });
  const legs = rebuildJourneyForward({ connections: chain.connections, then: result.then }, "A");

  assert.equal(result.latestReady.get("A"), t("08:10"));
  assert.deepEqual(
    legs.map((leg) => [leg.kind, leg.from, leg.to]),
    [
      ["walk", "A", "B"],
      ["walk", "B", "C"],
      ["ride", "C", "D"],
    ]
  );
});

test("mergeWalks joins back-to-back walks into one", () => {
  const ride = { kind: "ride", trip: "T1", from: "C", to: "D", dep: 0, arr: 1 };
  assert.deepEqual(
    mergeWalks([
      { kind: "walk", from: "A", to: "B" },
      { kind: "walk", from: "B", to: "C" },
      ride,
      { kind: "walk", from: "D", to: "E" },
    ]),
    [{ kind: "walk", from: "A", to: "C" }, ride, { kind: "walk", from: "D", to: "E" }]
  );
});
