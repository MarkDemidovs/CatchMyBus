import { getConnections } from "./connections.js";
import { sql } from "./db.js";
import { roundTripStatus } from "./roundTrip.js";
import {
  byArrivalDesc,
  earliestArrival,
  latestDeparture,
  mergeWalks,
  rebuildJourney,
  rebuildJourneyForward,
} from "./router.js";

const MAX_CACHED_DAYS = 3;
const LAST_HOME_DEADLINE_SEC = 28 * 3600;
const NEXT_OPTION_GAP_SEC = 60;

const days = new Map();
let neighboursPromise = null;

function loadDay(date) {
  if (!days.has(date)) {
    const promise = getConnections(date).then((connections) => ({
      connections,
      arrivalOrder: byArrivalDesc(connections),
    }));
    promise.catch(() => days.delete(date));
    days.set(date, promise);
    if (days.size > MAX_CACHED_DAYS) {
      days.delete(days.keys().next().value);
    }
  }
  return days.get(date);
}

async function fetchNeighbours() {
  const rows = await sql`SELECT from_feed, from_stop, to_feed, to_stop FROM transfers`;
  const neighbours = new Map();
  for (const row of rows) {
    const from = `${row.from_feed}:${row.from_stop}`;
    if (!neighbours.has(from)) neighbours.set(from, []);
    neighbours.get(from).push(`${row.to_feed}:${row.to_stop}`);
  }
  return neighbours;
}

function loadNeighbours() {
  if (!neighboursPromise) {
    neighboursPromise = fetchNeighbours();
    neighboursPromise.catch(() => {
      neighboursPromise = null;
    });
  }
  return neighboursPromise;
}

function summarise(legs, bufferSec) {
  const rides = legs.filter((leg) => leg.kind === "ride");
  if (rides.length === 0) return null;
  const lastRide = legs.lastIndexOf(rides.at(-1));
  const walksAtEnd = legs.length - 1 - lastRide;
  return {
    depart: rides[0].dep,
    arrive: rides.at(-1).arr + walksAtEnd * bufferSec,
    changes: rides.length - 1,
    legs: mergeWalks(legs),
  };
}

async function latestJourney({ from, to, date, deadlineSec, bufferSec }) {
  const [{ connections, arrivalOrder }, neighbours] = await Promise.all([loadDay(date), loadNeighbours()]);
  const result = latestDeparture({
    connections,
    arrivalOrder,
    neighbours,
    origin: from,
    target: to,
    deadlineSec,
    bufferSec,
  });
  const legs = rebuildJourneyForward({ connections, then: result.then }, from);
  return legs && summarise(legs, bufferSec);
}

export async function planDepartAfter({ from, to, date, afterSec, bufferSec, count = 3 }) {
  const [{ connections }, neighbours] = await Promise.all([loadDay(date), loadNeighbours()]);
  const options = [];
  let startSec = afterSec;

  while (options.length < count) {
    const result = earliestArrival({ connections, neighbours, start: from, startSec, bufferSec, target: to });
    const legs = rebuildJourney({ connections, how: result.how }, to);
    const earliest = legs && summarise(legs, bufferSec);
    if (!earliest) break;

    const leaveLatest = await latestJourney({ from, to, date, deadlineSec: earliest.arrive, bufferSec });
    const option = leaveLatest && leaveLatest.depart >= startSec ? leaveLatest : earliest;

    options.push(option);
    startSec = option.depart + NEXT_OPTION_GAP_SEC;
  }

  return options;
}

export async function planArriveBy({ from, to, date, arriveBySec, bufferSec, count = 3 }) {
  const options = [];
  let deadlineSec = arriveBySec;

  while (options.length < count) {
    const option = await latestJourney({ from, to, date, deadlineSec, bufferSec });
    if (!option) break;
    options.push(option);
    deadlineSec = option.arrive - NEXT_OPTION_GAP_SEC;
  }

  return options;
}

export function lastConnection({ from, to, date, bufferSec }) {
  return latestJourney({ from, to, date, deadlineSec: LAST_HOME_DEADLINE_SEC, bufferSec });
}

export async function planRoundTrip({
  from,
  to,
  date,
  departAfterSec,
  arriveBySec,
  returnDate = date,
  returnAfterSec,
  bufferMin = 5,
  count = 3,
}) {
  const bufferSec = bufferMin * 60;

  const [there, back, lastHome] = await Promise.all([
    arriveBySec === undefined
      ? planDepartAfter({ from, to, date, afterSec: departAfterSec, bufferSec, count })
      : planArriveBy({ from, to, date, arriveBySec, bufferSec, count }),
    planDepartAfter({ from: to, to: from, date: returnDate, afterSec: returnAfterSec, bufferSec, count }),
    lastConnection({ from: to, to: from, date: returnDate, bufferSec }),
  ]);

  return {
    there,
    back,
    lastHome,
    ...roundTripStatus({ there, back, lastHome, date, returnDate, returnAfterSec }),
  };
}
