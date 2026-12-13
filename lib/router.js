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

export function byArrivalDesc(connections) {
  return connections
    .map((_, i) => i)
    .sort((a, b) => connections[b].arr - connections[a].arr);
}

export function latestDeparture({
  connections,
  arrivalOrder = byArrivalDesc(connections),
  neighbours,
  origin,
  target,
  deadlineSec,
  bufferSec,
}) {
  const latestArrive = new Map([[target, deadlineSec]]);
  const latestReady = new Map([[target, deadlineSec]]);
  const ridesLeft = new Map([[target, 0]]);
  const then = new Map([[target, { kind: "end" }]]);
  const alightAt = new Map();

  for (const prev of neighboursOf(neighbours, target)) {
    latestArrive.set(prev, deadlineSec - bufferSec);
    latestReady.set(prev, deadlineSec - bufferSec);
    ridesLeft.set(prev, 0);
    then.set(prev, { kind: "walk", to: target });
  }

  const isBetter = (stop, sec, rides) => {
    const best = latestReady.get(stop) ?? -Infinity;
    return sec > best || (sec === best && rides < (ridesLeft.get(stop) ?? Infinity));
  };

  for (const i of arrivalOrder) {
    const c = connections[i];

    if (origin && latestReady.has(origin) && c.arr < latestReady.get(origin)) break;

    if (c.arr <= (latestArrive.get(c.to) ?? -Infinity)) {
      const rides = ridesLeft.get(c.to);
      const current = alightAt.get(c.trip);
      if (!current || rides < current.rides) {
        alightAt.set(c.trip, { index: i, rides });
      }
    }

    const exit = alightAt.get(c.trip);
    if (!exit) continue;
    const rides = exit.rides + 1;
    if (!isBetter(c.from, c.dep, rides)) continue;

    latestReady.set(c.from, c.dep);
    latestArrive.set(c.from, c.dep - bufferSec);
    ridesLeft.set(c.from, rides);
    then.set(c.from, { kind: "ride", board: i, alight: exit.index });

    for (const prev of neighboursOf(neighbours, c.from)) {
      const walkOut = c.dep - bufferSec;
      if (isBetter(prev, walkOut, rides)) {
        latestArrive.set(prev, walkOut);
        latestReady.set(prev, walkOut);
        ridesLeft.set(prev, rides);
        then.set(prev, { kind: "walk", to: c.from });
      }
    }
  }

  return { latestReady, then };
}

export function rebuildJourneyForward({ connections, then }, origin) {
  if (!then.has(origin)) return null;

  const legs = [];
  let stop = origin;
  while (then.get(stop).kind !== "end") {
    const step = then.get(stop);
    if (step.kind === "walk") {
      legs.push({ kind: "walk", from: stop, to: step.to });
      stop = step.to;
    } else {
      const board = connections[step.board];
      const alight = connections[step.alight];
      legs.push({
        kind: "ride",
        trip: board.trip,
        from: board.from,
        to: alight.to,
        dep: board.dep,
        arr: alight.arr,
      });
      stop = alight.to;
    }
  }
  return legs;
}
