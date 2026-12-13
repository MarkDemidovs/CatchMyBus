import { sql } from "./db.js";

const WEEKDAY_COLUMNS = Object.freeze({
  monday: "monday",
  tuesday: "tuesday",
  wednesday: "wednesday",
  thursday: "thursday",
  friday: "friday",
  saturday: "saturday",
  sunday: "sunday",
});

export function buildWeekdayServicesQuery(weekday) {
  if (typeof weekday !== "string" || !Object.hasOwn(WEEKDAY_COLUMNS, weekday)) {
    throw new RangeError("weekday must be a lowercase weekday name");
  }

  const column = WEEKDAY_COLUMNS[weekday];
  return `SELECT feed, service_id
FROM calendar
WHERE ${column} = TRUE
ORDER BY feed, service_id`;
}

export function getServicesForWeekday(weekday) {
  return sql.query(buildWeekdayServicesQuery(weekday), []);
}
