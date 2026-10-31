import fs from "node:fs";
import path from "node:path";

import { collectTests, readRegister, ROOT, type FoundTest } from "../../test/meta";

const register = readRegister();
const tests = collectTests();

/** Tests whose title names `id` as a whole word. */
function pinning(id: string): FoundTest[] {
  const word = new RegExp(`\\b${id}\\b`);
  return tests.filter((test) => word.test(test.title));
}

describe("guidelines/known bugs and the suite", () => {
  test("H-10: the register has every id from 1 up, once", () => {
    const ids = register.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const prefix of ["KB", "SG"]) {
      const numbers = ids.filter((id) => id.startsWith(prefix)).map((id) => Number(id.split("-")[1]));
      expect(numbers).toEqual(numbers.map((_, index) => index + 1));
    }
  });

  test("H-10: every id a test title names has a live register entry", () => {
    const live = new Set(register.filter((entry) => !entry.retired).map((entry) => entry.id));
    const named = tests.flatMap((test) =>
      [...test.title.matchAll(/\b(?:KB|SG)-\d+\b/g)].map((match) => ({ id: match[0], title: test.title })),
    );
    expect(named.filter(({ id }) => !live.has(id))).toEqual([]);
  });

  test("H-10: retired ids have no test", () => {
    for (const entry of register.filter((e) => e.retired)) expect(pinning(entry.id)).toEqual([]);
  });

  test("H-10: every live known bug has a test.failing, and every live spec gap a normal test", () => {
    const missing = register
      .filter((entry) => !entry.retired)
      .filter((entry) => {
        const pins = pinning(entry.id);
        return entry.id.startsWith("KB") ? !pins.some((test) => test.failing) : !pins.some((test) => !test.failing);
      })
      .map((entry) => entry.id);
    expect(missing).toEqual([]);
  });

  test("H-10: every test an entry lists exists and names the entry", () => {
    const wrong = register
      .filter((entry) => !entry.retired)
      .flatMap((entry) =>
        entry.tests
          .filter((id) => !pinning(entry.id).some((test) => test.id === id))
          .map((id) => `${entry.id} lists ${id}`),
      );
    expect(wrong).toEqual([]);
  });

  test("H-10: every test path an entry names exists", () => {
    for (const entry of register.filter((e) => !e.retired)) {
      const testsLine = /^Tests: (.*)$/m.exec(entry.body)![1];
      const paths = [...testsLine.matchAll(/__tests__\/[^\s,)]+/g)].map((match) => match[0]);
      expect(`${entry.id}: ${paths.length}`).not.toBe(`${entry.id}: 0`);
      for (const relative of paths) expect(fs.existsSync(path.join(ROOT, relative))).toBe(true);
    }
  });

  test("H-10: every live entry states its rules, symptom, repro, location and tests", () => {
    for (const entry of register.filter((e) => !e.retired)) {
      for (const label of ["Rules:", "Symptom:", "Repro:", "Where:", "Tests:"]) {
        expect(`${entry.id} ${entry.body}`).toContain(label);
      }
    }
  });
});
