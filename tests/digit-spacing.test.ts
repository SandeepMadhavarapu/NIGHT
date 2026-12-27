import { test } from "node:test";
import assert from "node:assert/strict";
import { decideSheet } from "../src/proof.ts";
import { parseBottle } from "../src/bottle.ts";

test("split digits never supply a trailing partial strength", () => {
  for (const value of ["1 . 5", "1. 5", "1 .5", "1..5", "1 5"]) {
    const line = "Metformin " + value + " mg";
    const { result } = decideSheet("MEDICINES\n" + line);
    assert.ok(result.status === "UNREADABLE" || !result.plan.medicines.length);
    const bottle = parseBottle(line);
    assert.ok("unreadable" in bottle || !bottle.dose);
  }
});
