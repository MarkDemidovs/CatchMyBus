export const WAIT_LIMIT_SEC = 15 * 60;

export function roundTripStatus({ there, back, lastHome, date, returnDate, returnAfterSec }) {
  if (there.length === 0) {
    return { status: "no_journey_there" };
  }

  if (returnDate === date && there[0].arrive > returnAfterSec) {
    return { status: "no_time_there", arriveSec: there[0].arrive };
  }

  if (!lastHome || back.length === 0 || returnAfterSec > lastHome.depart) {
    return { status: "too_late", lastHomeDepartSec: lastHome?.depart ?? null };
  }

  const waitSec = back[0].depart - returnAfterSec;
  if (waitSec > WAIT_LIMIT_SEC) {
    return { status: "wait", waitMin: Math.round(waitSec / 60) };
  }

  return { status: "works" };
}
