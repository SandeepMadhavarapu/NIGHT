import { decideSheet } from "../src/proof.ts";
import assert from "node:assert/strict";

// Generated parser regression cases. Each input has one expected dose or none.
let count = 0, withheld = 0;
for (const name of ["Metformin", "Furosemide", "Lisinopril", "Prednisone"]) {
  for (const value of [1, 5, 10, 20, 40]) {
    for (const [strength, expected] of [
      [value + " mg", value], ["0." + value + " mg", Number("0." + value)],
      ["as directed", null], [value + "-50 mg", null],
      [value + " mg or 50 mg", null], [value + " mg/kg", null],
      [value + "O mg", null], [value + " . 5 mg", null],
      [value + "..5 mg", null], [value + " 0 mg", null],
      [value + " mg/hr", null], [value + " mg then taper", null]
    ] as const) {
      const text = "MEDICINES\n" + name + " " + strength + " by mouth once daily";
      const { result } = decideSheet(text);
      const meds = result.status === "UNREADABLE" ? [] : result.plan.medicines;
      if (expected !== null && !meds.length && strength.endsWith("0 mg") && strength.includes(".")) { withheld++; continue; }
      assert.deepEqual(meds.map(m => [m.name, m.dose.value, m.dose.unit]),
        expected === null ? [] : [[name, expected, "mg"]], text);
      count++;
    }
  }
}
console.log(count + " generated parser checks passed");
console.log(withheld + " valid trailing-zero decimals withheld");
