import assert from "node:assert/strict";
import test from "node:test";
import { LATVIAN_LETTERS, PLAIN_LETTERS, cleanQuery, escapeLike, plainLowercase } from "./search.js";

test("both letter lists line up one to one", () => {
  assert.equal(LATVIAN_LETTERS.length, PLAIN_LETTERS.length);
});

test("plainLowercase turns Latvian letters into plain ones", () => {
  assert.equal(plainLowercase("Mālpils"), "malpils");
  assert.equal(plainLowercase("ĢIMNĀZIJA"), "gimnazija");
  assert.equal(plainLowercase("Šķiliņi"), "skilini");
  assert.equal(plainLowercase("Ļaudona, Žīguri, Čiekurkalns"), "laudona, ziguri, ciekurkalns");
});

test("plainLowercase leaves other characters alone", () => {
  assert.equal(plainLowercase('Kultūras centrs "Ulbrokas Pērle"'), 'kulturas centrs "ulbrokas perle"');
});

test("escapeLike stops % and _ from acting as wildcards", () => {
  assert.equal(escapeLike("50%_off!"), "50!%!_off!!");
});

test("cleanQuery trims, squeezes spaces and handles a missing value", () => {
  assert.equal(cleanQuery("  Siguldas   AO "), "siguldas ao");
  assert.equal(cleanQuery(null), "");
});
