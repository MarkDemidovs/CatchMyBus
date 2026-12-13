const RIGA = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Riga",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function rigaClock(now) {
  const parts = Object.fromEntries(RIGA.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    sec: Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second),
  };
}

export function earliestAtStop(now, minutesToStop) {
  if (!Number.isFinite(minutesToStop) || minutesToStop < 0) {
    throw new RangeError("minutesToStop must be 0 or more");
  }
  const { date, sec } = rigaClock(now);
  return { date, sec: sec + Math.round(minutesToStop * 60) };
}
