import fs from "node:fs";
import path from "node:path";

import { ROOT, walk } from "../../test/meta";

const SRC = path.join(ROOT, "src");

/** Lines that may legitimately hold a pattern below, as `file:trimmed line`. Reviewed one by one. */
const ALLOWED: string[] = [];

const LITERALS: { what: string; pattern: RegExp }[] = [
  { what: "a hex colour", pattern: /#[0-9a-fA-F]{3,8}\b/ },
  { what: "an rgb/hsl colour", pattern: /\b(?:rgba?|hsla?)\(/ },
  { what: "a numeric border radius", pattern: /[bB]orderRadius\s*:\s*-?\d|[bB]orderRadius=\{\s*-?\d/ },
  { what: "a numeric font size", pattern: /fontSize\s*(?::\s*|=\{\s*)-?\d/ },
];

/** The source lines of `.ts`/`.tsx` files under `dir`, comments dropped. */
function codeLines(dir: string): { file: string; line: string }[] {
  return walk(dir)
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => {
      const rel = path.relative(ROOT, file);
      const source = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ""));
      return source
        .split("\n")
        .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1").trim())
        .filter((line) => line !== "")
        .map((line) => ({ file: rel, line }));
    });
}

function offendersIn(lines: { file: string; line: string }[]): string[] {
  return lines.flatMap(({ file, line }) =>
    LITERALS.filter(({ pattern }) => pattern.test(line))
      .filter(() => !ALLOWED.includes(`${file}:${line}`))
      .map(({ what }) => `${file}: ${what}: ${line}`),
  );
}

describe("theme literals", () => {
  test.each(["app", "components"])("TH-01: nothing under src/%s writes a colour, radius or font size of its own", (dir) => {
    expect(offendersIn(codeLines(path.join(SRC, dir)))).toEqual([]);
  });

  test("TH-02: the scan finds each kind of literal and lets theme tokens through", () => {
    const sample = [
      { file: "x.tsx", line: 'color: "#fff",' },
      { file: "x.tsx", line: 'backgroundColor: "rgba(0,0,0,0.5)",' },
      { file: "x.tsx", line: "borderRadius: 12," },
      { file: "x.tsx", line: "fontSize: 14," },
      { file: "x.tsx", line: "<SvgText fontSize={11}>" },
      { file: "x.tsx", line: "borderRadius: Radius.medium," },
      { file: "x.tsx", line: "...Type.label," },
      { file: "x.tsx", line: "color: OnAccent," },
    ];
    expect(offendersIn(sample).map((entry) => entry.split(": ")[1])).toEqual([
      "a hex colour",
      "an rgb/hsl colour",
      "a numeric border radius",
      "a numeric font size",
      "a numeric font size",
    ]);
  });
});
