// Checks the add-goal form's planned days against shared/recurrence-cases.json,
// the same cases the API's tests use (server/tests/test_recurrence.py).
// Run: npm run test:recurrence
import { readFileSync } from "node:fs";
import { occurrenceDates, type RepeatingFrequency } from "../src/features/goals/recurrence";
import { fromDateKey, toDateKey } from "../src/lib/dates";

interface Case {
  name: string;
  start: string;
  deadline: string;
  frequency: RepeatingFrequency;
  frequency_value?: number;
  expected: string[];
}

const { cases } = JSON.parse(
  readFileSync(new URL("../../shared/recurrence-cases.json", import.meta.url), "utf8")
) as { cases: Case[] };

let failed = 0;
for (const c of cases) {
  const got = occurrenceDates(fromDateKey(c.start), fromDateKey(c.deadline), c.frequency, c.frequency_value).map(toDateKey);
  const ok = JSON.stringify(got) === JSON.stringify(c.expected);
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${c.name}${ok ? "" : `\n     expected ${c.expected.join(", ")}\n     got      ${got.join(", ")}`}`);
}
console.log(`${cases.length - failed} of ${cases.length} passed`);
process.exit(failed ? 1 : 0);
