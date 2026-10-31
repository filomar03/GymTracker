import { catalogueIds, collectTests, readCatalogue, testsIn } from "../../test/meta";

const entries = catalogueIds(readCatalogue()).filter((id) => !id.startsWith("DV-"));
const tests = collectTests();

describe("the test catalogue", () => {
  test("H-14: the catalogue has its entries, each once", () => {
    expect(entries.length).toBeGreaterThan(300);
    expect(new Set(entries).size).toBe(entries.length);
  });

  test("H-14: every catalogue entry has a test whose title starts with its id", () => {
    const covered = new Set(tests.map((test) => test.id));
    expect(entries.filter((id) => !covered.has(id))).toEqual([]);
  });

  test("H-14: every test title starts with a catalogue id", () => {
    expect(tests.filter((test) => test.id === null).map((test) => `${test.file}: ${test.title}`)).toEqual([]);
  });

  test("H-14: no test title uses an unknown catalogue id", () => {
    const known = new Set(entries);
    expect(tests.filter((test) => test.id !== null && !known.has(test.id)).map((test) => test.title)).toEqual([]);
  });

  test("H-14: the scanner reads plain, failing and table tests", () => {
    // Built from parts, so the suite's own scan does not read these as tests.
    const t = "test";
    const found = testsIn(`
      ${t}("A-01: plain", () => {});
      ${t}.failing("B-02 KB-1: failing", () => {});
      ${t}.each([[1, "x)"], [2, "y"]])("C-03: table %d", () => {});
      ${t}(\`D-04: template\`, () => {});
      ${t}("no id", () => {});
    `);
    expect(found.map((test) => [test.id, test.failing])).toEqual([
      ["A-01", false],
      ["B-02", true],
      ["C-03", false],
      ["D-04", false],
      [null, false],
    ]);
  });
});
