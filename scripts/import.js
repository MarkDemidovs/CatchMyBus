import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "../lib/db.js";

const DATA_ROOT = path.resolve(import.meta.dirname, "../..");
const FEEDS = {
  bus: path.join(DATA_ROOT, "gtfs-latvia-lv"),
  train: path.join(DATA_ROOT, "gtfs-vivi"),
};
const CHUNK_SIZE = 1000;

function readGtfsFile(filePath) {
  const text = readFileSync(filePath, "utf8").replace(/^﻿/, "");
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");

  const header = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const row = {};
    header.forEach((column, i) => {
      row[column] = values[i] ?? "";
    });
    return row;
  });
}

function splitLine(line) {
  return line.split(",").map((field) => {
    const trimmed = field.trim();
    if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return trimmed.slice(1, -1);
    }
    return trimmed;
  });
}

function toSeconds(time) {
  const [h, m, s] = time.split(":").map(Number);
  return h * 3600 + m * 60 + s;
}

function toDate(yyyymmdd) {
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

function toInt(value) {
  return Number.parseInt(value, 10);
}

function orNull(value) {
  return value === "" ? null : value;
}

const TABLES = [
  {
    table: "stops",
    file: "stops.txt",
    columns: ["stop_id", "stop_name", "stop_lat", "stop_lon"],
    convert: (row) => [row.stop_id, row.stop_name, Number(row.stop_lat), Number(row.stop_lon)],
  },
  {
    table: "routes",
    file: "routes.txt",
    columns: ["route_id", "route_short_name", "route_long_name", "route_type"],
    convert: (row) => [row.route_id, orNull(row.route_short_name), orNull(row.route_long_name), toInt(row.route_type)],
  },
  {
    table: "trips",
    file: "trips.txt",
    columns: ["trip_id", "route_id", "service_id", "trip_headsign"],
    convert: (row) => [row.trip_id, row.route_id, row.service_id, orNull(row.trip_headsign)],
  },
  {
    table: "stop_times",
    file: "stop_times.txt",
    columns: ["trip_id", "stop_sequence", "stop_id", "arrival_sec", "departure_sec"],
    convert: (row) => [
      row.trip_id,
      toInt(row.stop_sequence),
      row.stop_id,
      toSeconds(row.arrival_time),
      toSeconds(row.departure_time),
    ],
  },
  {
    table: "calendar",
    file: "calendar.txt",
    columns: [
      "service_id",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
      "start_date",
      "end_date",
    ],
    convert: (row) => [
      row.service_id,
      row.monday === "1",
      row.tuesday === "1",
      row.wednesday === "1",
      row.thursday === "1",
      row.friday === "1",
      row.saturday === "1",
      row.sunday === "1",
      toDate(row.start_date),
      toDate(row.end_date),
    ],
  },
  {
    table: "calendar_dates",
    file: "calendar_dates.txt",
    columns: ["service_id", "date", "exception_type"],
    convert: (row) => [row.service_id, toDate(row.date), toInt(row.exception_type)],
  },
];

function findBadValues(values) {
  return values.some((value) => value === undefined || Number.isNaN(value));
}

function loadTable(dir, { table, file, convert }) {
  const rows = readGtfsFile(path.join(dir, file)).map(convert);

  const bad = rows.filter(findBadValues);
  if (bad.length > 0) {
    console.error(`Bad rows in ${file}:`, bad.slice(0, 5));
    throw new Error(`${bad.length} bad rows in ${file} — nothing was imported.`);
  }

  console.log(`Read ${rows.length} rows from ${file}`);
  return rows;
}

function insertQueries(feed, table, columns, rows) {
  const allColumns = ["feed", ...columns];
  const width = allColumns.length;
  const queries = [];

  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const placeholders = chunk
      .map((_, r) => `(${allColumns.map((_, c) => `$${r * width + c + 1}`).join(", ")})`)
      .join(", ");
    const params = chunk.flatMap((row) => [feed, ...row]);

    queries.push(sql.query(`INSERT INTO ${table} (${allColumns.join(", ")}) VALUES ${placeholders}`, params));
  }

  return queries;
}

async function importFeed(feed, dir) {
  console.log(`\n=== ${feed} (${dir})`);
  const loaded = TABLES.map((spec) => ({ ...spec, rows: loadTable(dir, spec) }));

  const queries = [];
  for (const { table } of loaded) {
    queries.push(sql.query(`DELETE FROM ${table} WHERE feed = $1`, [feed]));
  }
  for (const { table, columns, rows } of loaded) {
    queries.push(...insertQueries(feed, table, columns, rows));
  }

  console.log(`Sending ${queries.length} queries in one transaction...`);
  await sql.transaction(queries);

  for (const { table, rows } of loaded) {
    console.log(`Imported ${rows.length} ${feed} rows into ${table}`);
  }
}

const requested = process.argv.slice(2);
const feeds = requested.length > 0 ? requested : Object.keys(FEEDS);

const unknown = feeds.filter((feed) => !FEEDS[feed]);
if (unknown.length > 0) {
  throw new Error(`Unknown feed: ${unknown.join(", ")}. Use: ${Object.keys(FEEDS).join(", ")}`);
}

for (const feed of feeds) {
  await importFeed(feed, FEEDS[feed]);
}
