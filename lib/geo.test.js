import assert from "node:assert/strict";
import test from "node:test";
import { boundingBox, haversine } from "./geo.js";

test("haversine: Siguldas AO bus stop to Sigulda train station is about 43 m", () => {
  const metres = haversine(57.1535089, 24.8546498, 57.1531248877042, 24.8546207427716);
  assert.ok(metres > 40 && metres < 46, `got ${metres}`);
});

test("haversine: Riga to Valmiera is about 100 km in a straight line", () => {
  const metres = haversine(56.9496, 24.1052, 57.5224, 25.4409);
  assert.ok(metres > 95000 && metres < 105000, `got ${metres}`);
});

test("haversine: the same point is 0 m away", () => {
  assert.equal(haversine(57, 25, 57, 25), 0);
});

test("boundingBox contains points that are within the radius", () => {
  const box = boundingBox(57.15, 24.85, 1000);
  const north = 57.15 + 0.0089;
  const east = 24.85 + 0.0164;

  assert.ok(north < box.maxLat);
  assert.ok(east < box.maxLon);
  assert.ok(haversine(57.15, 24.85, north, 24.85) < 1000);
  assert.ok(haversine(57.15, 24.85, 57.15, east) < 1000);
});
