import fs from "node:fs";
import path from "node:path";

import { collectTests, ROOT } from "../../test/meta";

/** The data-layer rule ids of a spec's sections 1 and 2. */
function dataRules(spec: string): string[] {
  const start = spec.indexOf("## 1. DB layer");
  const end = spec.indexOf("## 3. Mechanisms");
  const sections = spec.slice(start, end);
  return [...new Set([...sections.matchAll(/\bR-(?:DB|INV|PLAN|SES)-[A-Z0-9]+(?:-[A-Z0-9]+)*/g)].map((match) => match[0]))];
}

/** Whether `title` names `rule` as a whole id, not as the start of a longer one. */
function namesRule(title: string, rule: string): boolean {
  return new RegExp(`(^|[^A-Z0-9-])${rule}($|[^A-Z0-9-])`).test(title);
}

const spec = fs.readFileSync(path.join(ROOT, "guidelines", "SPEC-LLM-v2.md"), "utf8");
const titles = collectTests().map((test) => test.title);

describe("rule coverage", () => {
  test("H-11: the audit finds the rules of the spec", () => {
    const rules = dataRules(spec);
    expect(rules).toEqual(
      expect.arrayContaining(["R-DB-TIME", "R-INV-1", "R-INV-4", "R-PLAN-REACTIVATE", "R-SES-LATEST-IN-WINDOW"]),
    );
    expect(rules.length).toBeGreaterThan(20);
  });

  test("H-11: every data rule of the spec appears in some test title", () => {
    const missing = dataRules(spec).filter((rule) => !titles.some((title) => namesRule(title, rule)));
    expect(missing).toEqual([]);
  });

  test("H-11: an id is not found through a longer one", () => {
    expect(namesRule("X R-SES-DAYS: y", "R-SES-DAY")).toBe(false);
    expect(namesRule("X R-SES-DAY: y", "R-SES-DAY")).toBe(true);
    expect(namesRule("X R-INV-1 R-INV-2: y", "R-INV-2")).toBe(true);
  });
});
