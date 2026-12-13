import { sql } from "../lib/db.js";
import { haversine } from "../lib/geo.js";

const MAX_DISTANCE_M = 400;
const CELL_LAT = MAX_DISTANCE_M / 111320;
const NORTHERNMOST_LAT = 58.1;
const CELL_LON = MAX_DISTANCE_M / (111320 * Math.cos((NORTHERNMOST_LAT * Math.PI) / 180));
const CHUNK_SIZE = 1000;

function cellKey(x, y) {
  return `${x}:${y}`;
}

function buildGrid(stops) {
  const grid = new Map();
  for (const stop of stops) {
    stop.x = Math.floor(stop.stop_lon / CELL_LON);
    stop.y = Math.floor(stop.stop_lat / CELL_LAT);
    const key = cellKey(stop.x, stop.y);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(stop);
  }
  return grid;
}

function findTransfers(stops) {
  const grid = buildGrid(stops);
  const pairs = [];

  for (const stop of stops) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const other of grid.get(cellKey(stop.x + dx, stop.y + dy)) ?? []) {
          if (other === stop) continue;
          const distance = haversine(stop.stop_lat, stop.stop_lon, other.stop_lat, other.stop_lon);
          if (distance <= MAX_DISTANCE_M) {
            pairs.push([stop.feed, stop.stop_id, other.feed, other.stop_id, Math.round(distance)]);
          }
        }
      }
    }
  }

  return pairs;
}

function insertQueries(pairs) {
  const queries = [];
  for (let i = 0; i < pairs.length; i += CHUNK_SIZE) {
    const chunk = pairs.slice(i, i + CHUNK_SIZE);
    const placeholders = chunk
      .map((_, r) => `($${r * 5 + 1}, $${r * 5 + 2}, $${r * 5 + 3}, $${r * 5 + 4}, $${r * 5 + 5})`)
      .join(", ");
    queries.push(
      sql.query(
        `INSERT INTO transfers (from_feed, from_stop, to_feed, to_stop, distance_m) VALUES ${placeholders}`,
        chunk.flat()
      )
    );
  }
  return queries;
}

await sql`
  CREATE TABLE IF NOT EXISTS transfers (
    from_feed  text NOT NULL,
    from_stop  text NOT NULL,
    to_feed    text NOT NULL,
    to_stop    text NOT NULL,
    distance_m int  NOT NULL,
    PRIMARY KEY (from_feed, from_stop, to_feed, to_stop)
  )
`;

const stops = await sql`SELECT feed, stop_id, stop_lat, stop_lon FROM stops`;
console.log(`Loaded ${stops.length} stops`);

const pairs = findTransfers(stops);
const crossFeed = pairs.filter(([fromFeed, , toFeed]) => fromFeed !== toFeed).length;
console.log(`Found ${pairs.length} transfers within ${MAX_DISTANCE_M} m (${crossFeed} between bus and train)`);

await sql.transaction([sql`DELETE FROM transfers`, ...insertQueries(pairs)]);
console.log(`Saved ${pairs.length} transfers`);
