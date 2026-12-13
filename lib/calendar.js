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

export function buildWeekdayServicesQuery(weekday) {
  if (typeof weekday !== "string" || !Object.hasOwn(WEEKDAY_COLUMNS, weekday)) {
    throw new RangeError("weekday must be a lowercase weekday name");
  }

  const column = WEEKDAY_COLUMNS[weekday];
  return `SELECT feed, service_id
FROM calendar
WHERE ${column} = TRUE
  AND start_date <= $1::date
  AND end_date >= $1::date
ORDER BY feed, service_id`;
}

export function applyCalendarExceptions(services, exceptions) {
  const activeServices = new Map(
    services.map((service) => [
      JSON.stringify([service.feed, service.service_id]),
      service,
    ])
  );

  for (const exception of exceptions) {
    const key = JSON.stringify([exception.feed, exception.service_id]);

    switch (exception.exception_type) {
      case 1:
        activeServices.set(key, {
          feed: exception.feed,
          service_id: exception.service_id,
        });
        break;
      case 2:
        activeServices.delete(key);
        break;
      default:
        throw new Error(
          `Unsupported calendar exception_type: ${exception.exception_type}`
        );
    }
  }

  return [...activeServices.values()].sort(
    (left, right) =>
      left.feed.localeCompare(right.feed) ||
      left.service_id.localeCompare(right.service_id)
  );
}

export async function getServicesForWeekday(weekday, date) {
  if (!isValidIsoDate(date)) {
    throw new RangeError("date must be a valid YYYY-MM-DD date");
  }

  const [services, exceptions] = await Promise.all([
    sql.query(buildWeekdayServicesQuery(weekday), [date]),
    sql.query(
      `SELECT feed, service_id, exception_type
FROM calendar_dates
WHERE date = $1::date
ORDER BY feed, service_id`,
      [date]
    ),
  ]);

  return applyCalendarExceptions(services, exceptions);
}
