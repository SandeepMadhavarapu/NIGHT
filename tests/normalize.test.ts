import assert from "node:assert/strict";
import { test } from "node:test";
import { dosesEqual, normalizeName, parseDose } from "../src/normalize.ts";

test("normalizeName ignores case and punctuation", () => {
  assert.equal(normalizeName("FUROSEMIDE"), "furosemide");
  assert.equal(normalizeName("Insulin  glargine"), "insulin glargine");
});

test("parseDose rejects a missing or zero amount", () => {
  assert.equal(parseDose(0, "mg"), null);
  assert.equal(parseDose(-5, "mg"), null);
  assert.equal(parseDose(40, "tablet"), null);
});

test("milligrams and mg are the same dose", () => {
  const left = parseDose(40, "milligrams");
  const right = parseDose(40, "mg");
  assert.ok(left && right);
  if (!left || !right) return;
  assert.equal(dosesEqual(left, right), true);
});

test("mcg and mg are different doses", () => {
  const left = parseDose(20, "mcg");
  const right = parseDose(20, "mg");
  assert.ok(left && right);
  if (!left || !right) return;
  assert.equal(dosesEqual(left, right), false);
});
