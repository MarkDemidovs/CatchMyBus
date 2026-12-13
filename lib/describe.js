import { sql } from "./db.js";

function splitKeys(keys) {
  const feeds = [];
  const ids = [];
  for (const key of keys) {
    const at = key.indexOf(":");
    feeds.push(key.slice(0, at));
    ids.push(key.slice(at + 1));
  }
  return { feeds, ids };
}

async function stopNames(keys) {
  if (keys.size === 0) return new Map();
  const { feeds, ids } = splitKeys(keys);
  const rows = await sql`
    SELECT feed, stop_id, stop_name
    FROM stops
    WHERE (feed, stop_id) IN (SELECT * FROM unnest(${feeds}::text[], ${ids}::text[]))
  `;
  return new Map(rows.map((row) => [`${row.feed}:${row.stop_id}`, row.stop_name]));
}

async function tripRoutes(keys) {
  if (keys.size === 0) return new Map();
  const { feeds, ids } = splitKeys(keys);
  const rows = await sql`
    SELECT t.feed, t.trip_id, r.route_short_name, r.route_long_name, r.route_type
    FROM trips t
    JOIN routes r ON r.feed = t.feed AND r.route_id = t.route_id
    WHERE (t.feed, t.trip_id) IN (SELECT * FROM unnest(${feeds}::text[], ${ids}::text[]))
  `;
  return new Map(
    rows.map((row) => [
      `${row.feed}:${row.trip_id}`,
      {
        mode: row.route_type === 2 ? "train" : "bus",
        line: row.route_short_name,
        name: row.route_long_name,
      },
    ])
  );
}

export async function describeJourneys(journeys) {
  const present = journeys.filter(Boolean);
  const stops = new Set();
  const trips = new Set();
  for (const journey of present) {
    for (const leg of journey.legs) {
      stops.add(leg.from);
      stops.add(leg.to);
      if (leg.kind === "ride") trips.add(leg.trip);
    }
  }

  const [names, routes] = await Promise.all([stopNames(stops), tripRoutes(trips)]);

  for (const journey of present) {
    journey.legs = journey.legs.map((leg) => ({
      ...leg,
      fromName: names.get(leg.from) ?? leg.from,
      toName: names.get(leg.to) ?? leg.to,
      ...(leg.kind === "ride" ? routes.get(leg.trip) : {}),
    }));
  }
  return journeys;
}

export async function describeRoundTrip(roundTrip) {
  await describeJourneys([...roundTrip.there, ...roundTrip.back, roundTrip.lastHome]);
  return roundTrip;
}
