
import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "../lib/db.js";

const FEED = "bus";
const DEFAULT_DIR = path.resolve(import.meta.dirname, "../../gtfs-latvia-lv");
const CHUNK_SIZE = 1000; 

function readGtfsFile(filePath) {
  const text = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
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


async function importStops(dir) {
  const rows = readGtfsFile(path.join(dir, "stops.txt"));
  console.log(`Read ${rows.length} stops from ${dir}`);

  const stops = rows.map((row) => [
    FEED,
    row.stop_id,
    row.stop_name,
    Number(row.stop_lat),
    Number(row.stop_lon),
  ]);

  const bad = stops.filter(([, id, name, lat, lon]) => !id || !name || Number.isNaN(lat) || Number.isNaN(lon));
  if (bad.length > 0) {
    console.error("Rows with missing or invalid values:", bad.slice(0, 5));
    throw new Error(`${bad.length} bad rows — nothing was imported.`);
  }

  const queries = [sql`DELETE FROM stops WHERE feed = ${FEED}`];

  for (let i = 0; i < stops.length; i += CHUNK_SIZE) {
    const chunk = stops.slice(i, i + CHUNK_SIZE);

    const placeholders = chunk
      .map((_, r) => `($${r * 5 + 1}, $${r * 5 + 2}, $${r * 5 + 3}, $${r * 5 + 4}, $${r * 5 + 5})`)
      .join(", ");
    queries.push(
      sql.query(
        `INSERT INTO stops (feed, stop_id, stop_name, stop_lat, stop_lon) VALUES ${placeholders}`,
        chunk.flat()
      )
    );
  }

  await sql.transaction(queries);
  console.log(`Imported ${stops.length} ${FEED} stops in ${queries.length - 1} batches.`);
}

const dir = process.argv[2] ?? DEFAULT_DIR;
await importStops(dir);
