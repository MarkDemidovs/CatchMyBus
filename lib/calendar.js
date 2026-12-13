import { sql } from "./db.js";

const WEEKDAY_COLUMNS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

function isValidIsoDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date
  );
}

export function buildServicesForDateQuery(date, param = "$1") {
  if (!isValidIsoDate(date)) {
    throw new RangeError("date must be a valid YYYY-MM-DD date");
  }

  const weekday = WEEKDAY_COLUMNS[new Date(`${date}T00:00:00.000Z`).getUTCDay()];

  return `WITH date_exceptions AS (
  SELECT feed, service_id, exception_type
  FROM calendar_dates
  WHERE date = ${param}::date
),
regular_services AS (
  SELECT c.feed, c.service_id
  FROM calendar c
  WHERE c.${weekday} = TRUE
    AND c.start_date <= ${param}::date
    AND c.end_date >= ${param}::date
    AND NOT EXISTS (
      SELECT 1
      FROM date_exceptions e
      WHERE e.feed = c.feed
        AND e.service_id = c.service_id
        AND e.exception_type = 2
    )
),
added_services AS (
  SELECT feed, service_id
  FROM date_exceptions
  WHERE exception_type = 1
)
SELECT feed, service_id FROM regular_services
UNION
SELECT feed, service_id FROM added_services
ORDER BY feed, service_id`;
}

export function getServicesOnDate(date) {
  return sql.query(buildServicesForDateQuery(date), [date]);
}
