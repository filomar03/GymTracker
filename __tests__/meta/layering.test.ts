import fs from "node:fs";
import path from "node:path";

import { ROOT, walk } from "../../test/meta";

const SRC = path.join(ROOT, "src");

interface Import {
  file: string;
  /** The imported module, with a relative path resolved to its `@/` form. */
  module: string;
}

function importsIn(dir: string): Import[] {
  return walk(dir)
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => {
      const source = fs.readFileSync(file, "utf8");
      const specifiers = [...source.matchAll(/(?:from\s+|import\s+|require\(\s*|import\(\s*)["']([^"']+)["']/g)];
      return specifiers.map((match) => {
        const specifier = match[1];
        const module = specifier.startsWith(".")
          ? `@/${path.relative(SRC, path.resolve(path.dirname(file), specifier))}`
          : specifier;
        return { file: path.relative(ROOT, file), module };
      });
    });
}

describe("layering", () => {
  test.each(["app", "components", "hooks"])("SL-01 R-LAYER-1 R-LAYER-2: nothing under src/%s imports @/db", (dir) => {
    const offenders = importsIn(path.join(SRC, dir)).filter((entry) => /^@\/db(\/|$)/.test(entry.module));
    expect(offenders).toEqual([]);
  });

  test("SL-02 R-LAYER-2: only src/db and src/services import @/db/client", () => {
    const offenders = importsIn(SRC)
      .filter((entry) => entry.module === "@/db/client")
      .filter((entry) => !/^src\/(db|services)\//.test(entry.file));
    expect(offenders).toEqual([]);
  });

  test("SL-02 R-LAYER-2: the scan does see the services' own imports of the client", () => {
    const clientUsers = importsIn(SRC).filter((entry) => entry.module === "@/db/client");
    expect(clientUsers.map((entry) => entry.file)).toEqual(
      expect.arrayContaining(["src/db/repositories.ts", "src/services/workout.ts", "src/services/tracking.ts"]),
    );
  });
});
