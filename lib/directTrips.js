import { sql } from "./db.js";
import { buildServiceDaysQuery, serviceDaysParams } from "./serviceDays.js";

export function buildDirectTripsQuery(date) {
  return `WITH service_days AS (
${buildServiceDaysQuery(date)}
)
SELECT DISTINCT
  a.trip_id,
  r.route_short_name,
  r.route_long_name,
  t.trip_headsign,
  a.departure_sec - sd.shift AS depart_sec,
  b.arrival_sec - sd.shift AS arrive_sec
FROM stop_times a
JOIN stop_times b
  ON b.feed = a.feed
  AND b.trip_id = a.trip_id
  AND b.stop_sequence > a.stop_sequence
JOIN trips t ON t.feed = a.feed AND t.trip_id = a.trip_id
JOIN service_days sd ON sd.feed = t.feed AND sd.service_id = t.service_id
JOIN routes r ON r.feed = t.feed AND r.route_id = t.route_id
WHERE a.feed = $3
  AND a.stop_id = $4
  AND b.stop_id = $5
  AND a.departure_sec - sd.shift >= $6
ORDER BY depart_sec`;
}

export function findDirectTrips({ feed, fromStop, toStop, date, afterSec = 0 }) {
  return sql.query(buildDirectTripsQuery(date), [
    ...serviceDaysParams(date),
    feed,
    fromStop,
    toStop,
    afterSec,
  ]);
}
