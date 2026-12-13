export const DAY_SECONDS = 24 * 60 * 60;

export function previousDate(date) {
  const day = new Date(`${date}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

export function parseClock(text) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (!match) {
    throw new RangeError(`time must look like HH:MM, got "${text}"`);
  }
  const [, h, m, s = "0"] = match;
  if (Number(m) > 59 || Number(s) > 59) {
    throw new RangeError(`time must look like HH:MM, got "${text}"`);
  }
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

export function formatClock(seconds) {
  const days = Math.floor(seconds / DAY_SECONDS);
  const rest = seconds - days * DAY_SECONDS;
  const h = String(Math.floor(rest / 3600)).padStart(2, "0");
  const m = String(Math.floor((rest % 3600) / 60)).padStart(2, "0");
  return days > 0 ? `${h}:${m} (+${days})` : `${h}:${m}`;
}
