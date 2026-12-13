import { buildServicesForDateQuery } from "./calendar.js";
import { DAY_SECONDS, previousDate } from "./time.js";

export function buildServiceDaysQuery(date) {
  return `SELECT feed, service_id, 0 AS shift
FROM (${buildServicesForDateQuery(date, "$1")}) today
UNION ALL
SELECT feed, service_id, ${DAY_SECONDS} AS shift
FROM (${buildServicesForDateQuery(previousDate(date), "$2")}) yesterday`;
}

export function serviceDaysParams(date) {
  return [date, previousDate(date)];
}
