import { sql } from "./db.js";
import { buildServiceDaysQuery, serviceDaysParams } from "./serviceDays.js";

export function buildConnectionsQuery(date) {
  return `WITH service_days AS (
${buildServiceDaysQuery(date)}
),
hops AS (
  SELECT
    st.feed,
    st.trip_id,
    st.stop_id AS from_stop,
    st.departure_sec - sd.shift AS dep,
    LEAD(st.stop_id) OVER w AS to_stop,
    LEAD(st.arrival_sec) OVER w - sd.shift AS arr
  FROM stop_times st
  JOIN trips t ON t.feed = st.feed AND t.trip_id = st.trip_id
  JOIN service_days sd ON sd.feed = t.feed AND sd.service_id = t.service_id
  WINDOW w AS (PARTITION BY st.feed, st.trip_id, sd.shift ORDER BY st.stop_sequence)
)
SELECT feed, trip_id, from_stop, to_stop, dep, arr
FROM hops
WHERE to_stop IS NOT NULL
  AND to_stop <> from_stop
  AND dep >= 0
ORDER BY dep, arr`;
}

export async function getConnections(date) {
  const rows = await sql.query(buildConnectionsQuery(date), serviceDaysParams(date));
  return rows.map((row) => ({
    trip: `${row.feed}:${row.trip_id}`,
    from: `${row.feed}:${row.from_stop}`,
    to: `${row.feed}:${row.to_stop}`,
    dep: row.dep,
    arr: row.arr,
  }));
}
