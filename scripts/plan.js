import { parseArgs } from "node:util";
import { describeRoundTrip } from "../lib/describe.js";
import { planRoundTrip } from "../lib/planner.js";
import { formatClock, parseClock } from "../lib/time.js";

const { values } = parseArgs({
  options: {
    from: { type: "string" },
    to: { type: "string" },
    date: { type: "string" },
    after: { type: "string" },
    "arrive-by": { type: "string" },
    back: { type: "string" },
    "back-date": { type: "string" },
    buffer: { type: "string", default: "5" },
  },
});

const missing = ["from", "to", "date", "back"].filter((name) => !values[name]);
if (missing.length > 0 || (!values.after && !values["arrive-by"])) {
  console.error(
    "Usage: node --env-file=.env.local scripts/plan.js --from bus:14204 --to train:432 " +
      "--date 2026-12-11 (--after 06:00 | --arrive-by 12:00) --back 17:00 [--back-date YYYY-MM-DD] [--buffer 5]"
  );
  process.exit(1);
}

const STATUS = {
  works: () => "✅ works",
  wait: (r) => `⏳ wait — next journey home leaves in ${r.waitMin} min`,
  too_late: (r) =>
    r.lastHomeDepartSec === null
      ? "⚠️ too late — no way home that day"
      : `⚠️ too late — last connection home leaves ${formatClock(r.lastHomeDepartSec)}`,
  no_time_there: (r) => `❌ no time there — you'd arrive ${formatClock(r.arriveSec)}`,
  no_journey_there: () => "❌ no journey there found",
};

function printJourney(label, journey) {
  if (!journey) {
    console.log(`${label}  none`);
    return;
  }
  const changes = journey.changes === 1 ? "1 change" : `${journey.changes} changes`;
  console.log(`${label}  ${formatClock(journey.depart)} → ${formatClock(journey.arrive)}  (${changes})`);
  for (const leg of journey.legs) {
    if (leg.kind === "walk") {
      console.log(`      🚶 walk ${leg.fromName} → ${leg.toName}`);
    } else {
      const icon = leg.mode === "train" ? "🚆" : "🚌";
      const line = [leg.line, leg.name].filter(Boolean).join(" ");
      console.log(
        `      ${icon} ${formatClock(leg.dep)} ${leg.fromName} → ${formatClock(leg.arr)} ${leg.toName}   (${line})`
      );
    }
  }
}

const started = Date.now();
const roundTrip = await describeRoundTrip(
  await planRoundTrip({
    from: values.from,
    to: values.to,
    date: values.date,
    departAfterSec: values.after ? parseClock(values.after) : undefined,
    arriveBySec: values["arrive-by"] ? parseClock(values["arrive-by"]) : undefined,
    returnDate: values["back-date"] ?? values.date,
    returnAfterSec: parseClock(values.back),
    bufferMin: Number(values.buffer),
  })
);

console.log(`\n${STATUS[roundTrip.status](roundTrip)}   (planned in ${Date.now() - started} ms)\n`);
roundTrip.there.forEach((journey, i) => printJourney(`THERE ${i + 1}`, journey));
console.log();
roundTrip.back.forEach((journey, i) => printJourney(`BACK  ${i + 1}`, journey));
if (roundTrip.back.length === 0) console.log("BACK   none");
console.log();
printJourney("LAST HOME", roundTrip.lastHome);
