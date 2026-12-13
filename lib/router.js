function firstIndexAtOrAfter(connections, sec) {
  let low = 0;
  let high = connections.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (connections[mid].dep < sec) low = mid + 1;
    else high = mid;
  }
  return low;
}

function neighboursOf(neighbours, stop) {
  return neighbours?.get(stop) ?? [];
}

export function earliestArrival({
  connections,
  neighbours,
  start,
  startSec,
  bufferSec,
  target,
}) {
  const arrival = new Map([[start, startSec]]);
  const ready = new Map([[start, startSec]]);
  const how = new Map([[start, { kind: "start" }]]);
  const boardedAt = new Map();

  for (const next of neighboursOf(neighbours, start)) {
    arrival.set(next, startSec + bufferSec);
    ready.set(next, startSec + bufferSec);
    how.set(next, { kind: "walk", from: start });
  }

  for (let i = firstIndexAtOrAfter(connections, startSec); i < connections.length; i++) {
    const c = connections[i];

    if (target && arrival.has(target) && c.dep >= arrival.get(target)) break;

    if (!boardedAt.has(c.trip) && (ready.get(c.from) ?? Infinity) <= c.dep) {
      boardedAt.set(c.trip, i);
    }
    if (!boardedAt.has(c.trip)) continue;
    if (c.arr >= (arrival.get(c.to) ?? Infinity)) continue;

    arrival.set(c.to, c.arr);
    ready.set(c.to, c.arr + bufferSec);
    how.set(c.to, { kind: "ride", board: boardedAt.get(c.trip), alight: i });

    for (const next of neighboursOf(neighbours, c.to)) {
      const walkedIn = c.arr + bufferSec;
      if (walkedIn < (arrival.get(next) ?? Infinity)) {
        arrival.set(next, walkedIn);
        ready.set(next, walkedIn);
        how.set(next, { kind: "walk", from: c.to });
      }
    }
  }

  return { arrival, how };
}

export function rebuildJourney({ connections, how }, target) {
  if (!how.has(target)) return null;

  const legs = [];
  let stop = target;
  while (how.get(stop).kind !== "start") {
    const step = how.get(stop);
    if (step.kind === "walk") {
      legs.unshift({ kind: "walk", from: step.from, to: stop });
      stop = step.from;
    } else {
      const board = connections[step.board];
      const alight = connections[step.alight];
      legs.unshift({
        kind: "ride",
        trip: board.trip,
        from: board.from,
        to: alight.to,
        dep: board.dep,
        arr: alight.arr,
      });
      stop = board.from;
    }
  }
  return legs;
}
