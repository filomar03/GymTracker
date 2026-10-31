/**
 * Static reads of the suite and its registers, for the meta tests. The suite's
 * titles are found by scanning sources, so a meta test needs no other test to run.
 */
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(__dirname, "..");

export interface FoundTest {
  file: string;
  title: string;
  /** Declared with `test.failing`. */
  failing: boolean;
  /** The leading catalogue id, or null when the title has none. */
  id: string | null;
}

export function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

/** The index just past the string literal starting at `start`. */
function skipString(source: string, start: number): number {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length && source[i] !== quote) i += source[i] === "\\" ? 2 : 1;
  return i + 1;
}

/** The index just past the parenthesis matching the one before `start`. */
function skipArguments(source: string, start: number): number {
  let depth = 1;
  let i = start;
  while (i < source.length && depth > 0) {
    const char = source[i];
    if (char === '"' || char === "'" || char === "`") {
      i = skipString(source, i);
      continue;
    }
    if (char === "(") depth++;
    if (char === ")") depth--;
    i++;
  }
  return i;
}

const TEST_CALL = /\b(?:test|it)(\.failing)?(\.each)?\(/g;

/** Every test of `source` with a literal title, found by reading the calls. */
export function testsIn(source: string, file = ""): FoundTest[] {
  const found: FoundTest[] = [];
  for (const match of source.matchAll(TEST_CALL)) {
    let i = match.index + match[0].length;
    if (match[2]) {
      i = skipArguments(source, i);
      if (source[i] !== "(") continue;
      i++;
    }
    while (/\s/.test(source[i] ?? "")) i++;
    if (!['"', "'", "`"].includes(source[i])) continue;
    const end = skipString(source, i);
    const title = source.slice(i + 1, end - 1);
    found.push({
      file,
      title,
      failing: match[1] !== undefined,
      id: /^[A-Z]+-[A-Z]*\d+\b/.exec(title)?.[0] ?? null,
    });
  }
  return found;
}

/** Every test in the files of `__tests__`. */
export function collectTests(root = path.join(ROOT, "__tests__")): FoundTest[] {
  return walk(root)
    .filter((file) => /\.test\.tsx?$/.test(file))
    .flatMap((file) => testsIn(fs.readFileSync(file, "utf8"), path.relative(ROOT, file)));
}

export interface RegisterEntry {
  id: string;
  title: string;
  retired: boolean;
  body: string;
  /** Catalogue ids on its `Tests:` line. */
  tests: string[];
}

export const REGISTER_PATH = path.join(ROOT, "guidelines", "known bugs");

/** The entries of `guidelines/known bugs`. */
export function readRegister(text = fs.readFileSync(REGISTER_PATH, "utf8")): RegisterEntry[] {
  return [...text.matchAll(/^## ((?:KB|SG)-\d+): (.*)$([\s\S]*?)(?=^#|\s*$(?![\s\S]))/gm)].map((match) => {
    const testsLine = /^Tests: (.*)$/m.exec(match[3])?.[1] ?? "";
    return {
      id: match[1],
      title: match[2],
      retired: match[2] === "Retired",
      body: match[3],
      tests: [...testsLine.matchAll(/\b[A-Z]+-[A-Z]*\d+\b/g)].map((test) => test[0]),
    };
  });
}

/** The test catalogue: in the change until it is archived, then next to the register. */
export function readCatalogue(): string {
  const candidates = [
    path.join(ROOT, "openspec", "changes", "add-test-suite", "test-catalog.md"),
    path.join(ROOT, "guidelines", "test catalog"),
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error("The test catalogue is missing");
  return fs.readFileSync(found, "utf8");
}

/** Every entry id of the catalogue. */
export function catalogueIds(text = readCatalogue()): string[] {
  return [...text.matchAll(/^\s*- \*\*([A-Z]+-[A-Z]*\d+)\*\*/gm)].map((match) => match[1]);
}
