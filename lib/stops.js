import { sql } from "./db.js";
import { boundingBox, haversine } from "./geo.js";

export async function findNearbyStops({ lat, lon, radiusM = 1000, limit = 10 }) {
  const box = boundingBox(lat, lon, radiusM);

  const rows = await sql`
    SELECT feed, stop_id, stop_name, stop_lat, stop_lon
    FROM stops
    WHERE stop_lat BETWEEN ${box.minLat} AND ${box.maxLat}
      AND stop_lon BETWEEN ${box.minLon} AND ${box.maxLon}
  `;

  return rows
    .map((stop) => ({
      ...stop,
      distance_m: Math.round(haversine(lat, lon, stop.stop_lat, stop.stop_lon)),
    }))
    .filter((stop) => stop.distance_m <= radiusM)
    .sort((a, b) => a.distance_m - b.distance_m)
    .slice(0, limit);
}
