import { screen } from "@testing-library/react-native";
import { AppState, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Slider from "@react-native-community/slider";
import { SymbolView } from "expo-symbols";

import {
  expectRejectedUnchanged,
  failOn,
  recordWrites,
  resetDb,
  sql,
  TABLES,
} from "../../test/db";
import { createChain, ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import {
  allowInconsistentDb,
  assertDbConsistent,
  CHECKS,
  findViolations,
  type CheckName,
} from "../../test/invariants";
import { createRandom } from "../../test/random";
import { drainDialogs, renderApp, renderWithDialogs } from "../../test/render";
import { appStateListenerCount, setAppState } from "../../test/mocks/app-state";
import { isVolumeArmed, pressVolumeDown } from "../../test/mocks/volume-key";
import { at, withTimeZone } from "../../test/time";
import { showDialog } from "@/components/dialog";
import { captureVolumeDown } from "@/modules/volume-key";
import { completeSession, deleteSession, recordSet, startSession, updateSet } from "@/services/tracking";
import { createPlan, getActivePlans, getPlanDetail } from "@/services/workout";

const { assertDayFirst24h, probe } = require("../../test/setup/locale");

describe("locale and clock", () => {
  test("H-06: the locale formats day-first and 24 h, and anything else fails fast", () => {
    expect(probe(undefined)).toEqual({ date: "21 Oct", time: "14:32" });
    expect(() => assertDayFirst24h(probe(undefined))).not.toThrow();
    expect(() => assertDayFirst24h(probe("en-US"))).toThrow(/day-first and 24 h/);
  });

  test("H-13: changing the time zone really changes the local offset, and is restored", async () => {
    at("2026-07-01T00:00:00Z");
    expect(new Date().getTimezoneOffset()).toBe(0);
    await withTimeZone("Europe/Rome", () => {
      expect(new Date().getTimezoneOffset()).toBe(-120);
      expect(new Date().getHours()).toBe(2);
    });
    await withTimeZone("Asia/Kathmandu", () => expect(new Date().getTimezoneOffset()).toBe(-345));
    expect(new Date().getTimezoneOffset()).toBe(0);
    await expect(withTimeZone("Not/AZone", () => undefined)).rejects.toThrow();
    expect(new Date().getTimezoneOffset()).toBe(0);
  });
});

describe("native fakes", () => {
  test("H-12: every native fake imports and renders, and the controllable ones respond", async () => {
    await renderWithDialogs(
      <View>
        <Slider testID="slider" minimumValue={1} maximumValue={2} value={1.5} step={0.5} />
        <SymbolView name="trash" />
        <Svg width={10} height={10}>
          <Circle testID="circle" r={3} />
        </Svg>
        <Text>rendered</Text>
      </View>,
    );
    expect(screen.getByTestId("slider").props).toMatchObject({ minimumValue: 1, maximumValue: 2, value: 1.5, step: 0.5 });
    expect(screen.getByTestId("circle").props.r).toBe(3);

    const onDown = jest.fn();
    expect(isVolumeArmed()).toBe(false);
    const disarm = captureVolumeDown(onDown);
    expect(isVolumeArmed()).toBe(true);
    pressVolumeDown();
    expect(onDown).toHaveBeenCalledTimes(1);
    disarm();
    expect(isVolumeArmed()).toBe(false);
    pressVolumeDown();
    expect(onDown).toHaveBeenCalledTimes(1);

    const onChange = jest.fn();
    const sub = AppState.addEventListener("change", onChange);
    expect(appStateListenerCount()).toBe(1);
    setAppState("background");
    expect(onChange).toHaveBeenCalledWith("background");
    sub.remove();
    expect(appStateListenerCount()).toBe(0);
  });
});

describe("fresh database", () => {
  const tableRows = () => TABLES.map((table) => sql(`SELECT * FROM ${table}`).length);

  test("H-01: a test starts with all six tables empty and may fill them", async () => {
    expect(tableRows()).toEqual([0, 0, 0, 0, 0, 0]);
    await trackSession(await createPlan(planInput()), { at: "2026-10-21T10:00:00Z" });
    expect(tableRows().every((count) => count > 0)).toBe(true);
  });

  test("H-01: the next test starts with all six tables empty again", () => {
    expect(tableRows()).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe("failure injection and write audit", () => {
  test("H-03: failOn('SessionSet','INSERT','NEW.set_idx = 2') aborts only the second insert", async () => {
    const oneSet = await createPlan(planInput({ title: "One", exercises: [ex("A", { sets: 1 })] }));
    const twoSets = await createPlan(planInput({ title: "Two", exercises: [ex("B", { sets: 2 })] }));
    const two = await startSession(twoSets);
    failOn("SessionSet", "INSERT", "NEW.set_idx = 2");
    await expectRejectedUnchanged(() => completeSession(two), "injected");
    await deleteSession(two);
    const session = await startSession(oneSet);
    await completeSession(session);
    expect(sessionSets(session)).toHaveLength(1);
  });

  test("H-03: the function failOn returns removes the failure", async () => {
    const plan = await createPlan(planInput());
    const remove = failOn("Session", "INSERT");
    await expectRejectedUnchanged(() => startSession(plan), "injected");
    remove();
    expect(await startSession(plan)).toBe(1);
  });

  test("H-04: recordWrites logs table, operation, row id and changed columns, and nothing for a read", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1 })] }));
    const log = recordWrites();
    await getActivePlans();
    await getPlanDetail(plan);
    expect(log.writes()).toEqual([]);

    const session = await startSession(plan);
    await recordSet(session, 1, 1, 8, 0);
    expect(log.writes()).toEqual([
      { table: "Session", operation: "INSERT", rowId: session, changed: [] },
      { table: "SessionExercise", operation: "INSERT", rowId: 1, changed: [] },
      { table: "SessionSet", operation: "INSERT", rowId: 1, changed: [] },
    ]);

    log.clear();
    await updateSet(session, 1, 1, { weight: 5 });
    await updateSet(session, 1, 1, { weight: 5 });
    expect(log.writes()).toEqual([
      { table: "SessionSet", operation: "UPDATE", rowId: 1, changed: ["weight"] },
      { table: "SessionSet", operation: "UPDATE", rowId: 1, changed: [] },
    ]);

    log.clear();
    await deleteSession(session);
    expect(log.writes().map((write) => [write.table, write.operation])).toEqual([
      ["SessionSet", "DELETE"],
      ["SessionExercise", "DELETE"],
      ["Session", "DELETE"],
    ]);
  });
});

describe("consistency checker", () => {
  /** A plan with one exercise of 2 sets and a completed session, the base each corruption starts from. */
  async function base() {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 2 })] }));
    const session = await trackSession(plan, { at: "2026-10-21T10:00:00Z" });
    return { plan, session };
  }
  const offForeignKeys = (fn: () => void) => {
    sql("PRAGMA foreign_keys = OFF");
    fn();
    sql("PRAGMA foreign_keys = ON");
  };

  const corruptions: [CheckName, () => Promise<void> | void, RegExp][] = [
    [
      "foreign-keys",
      () =>
        offForeignKeys(() => {
          sql("INSERT INTO Session (id, workout_id, started_at, ended_at) VALUES (50, 999, 'a', 'b')");
        }),
      /Session row 50 references a missing WorkoutPlan/,
    ],
    [
      "integrity",
      () => {
        // A CHECK constraint that a stored row breaks: the writable schema is off limits.
        sql("CREATE TABLE _corrupt (x CHECK (x > 0))");
        sql("PRAGMA ignore_check_constraints = ON");
        sql("INSERT INTO _corrupt VALUES (-1)");
        sql("PRAGMA ignore_check_constraints = OFF");
      },
      /CHECK constraint failed in _corrupt/,
    ],
    [
      "R-INV-1",
      () => {
        sql("DROP INDEX idx_workoutplan_parent_id");
        sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (10, 'a', 1, 0), (11, 'b', 1, 1)");
      },
      /plans 10, 11 share parent 1/,
    ],
    [
      "R-INV-2",
      () => {
        sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (12, 'child', 1, 0)");
      },
      /active plan 1 has a child/,
    ],
    [
      "R-INV-3",
      () => {
        sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (13, 'lonely', NULL, 1)");
      },
      /hidden plan 13 has neither a session nor a child/,
    ],
    [
      "R-INV-4",
      () => {
        sql("INSERT INTO Session (id, workout_id, started_at, ended_at) VALUES (21, 1, 'a', NULL), (22, 1, 'b', NULL)");
      },
      /sessions 21, 22 are all in progress/,
    ],
    [
      "chain-acyclic",
      () => {
        sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (31, 'x', NULL, 1), (32, 'y', 31, 1)");
        sql("UPDATE WorkoutPlan SET parent_id = 32 WHERE id = 31");
      },
      /plan 31 is on a parent cycle/,
    ],
    [
      "positions",
      () => {
        sql("UPDATE WorkoutExercise SET position = 3");
      },
      /plan 1 has positions 3 on rows 1/,
    ],
    [
      "session-shape",
      () => {
        sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (41, 'other', NULL, 0)");
        sql("INSERT INTO WorkoutExercise (id, exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (41, 1, 41, 1, 2, 8, 90)");
        sql("UPDATE SessionExercise SET wk_ex_id = 41");
      },
      /session exercise 1 of session 1 uses another plan's row 41/,
    ],
    [
      "set-indexes",
      () => {
        sql("UPDATE SessionSet SET set_idx = 1");
      },
      /session exercise 1 has set indexes \[1, 1\] for 2 planned sets/,
    ],
    [
      "weights",
      () => {
        sql("UPDATE SessionSet SET weight = 1.2345 WHERE id = 1");
        sql("UPDATE SessionSet SET weight = -1 WHERE id = 2");
      },
      /set 1 holds weight 1\.2345/,
    ],
    [
      "reps",
      () => {
        sql("UPDATE SessionSet SET reps = -1 WHERE id = 2");
      },
      /set 2 holds reps -1/,
    ],
    [
      "feedback",
      () => {
        sql("UPDATE SessionExercise SET feedback = '   '");
      },
      /session exercise 1 holds blank feedback/,
    ],
    [
      "names",
      () => {
        sql("UPDATE WorkoutPlan SET title = ' padded'");
        sql("UPDATE Exercise SET name = ''");
      },
      /plan 1 has title " padded"/,
    ],
    [
      "ended-before-started",
      () => {
        sql("UPDATE Session SET ended_at = '2026-10-21T09:00:00.000Z'");
      },
      /session 1 ends at 2026-10-21T09:00:00\.000Z, before its start/,
    ],
  ];

  test("H-02: the corruption table covers every named check", () => {
    expect(corruptions.map(([check]) => check).sort()).toEqual([...CHECKS].sort());
  });

  test.each(corruptions)("H-02: a database corrupted for %s names the violation and the rows", async (check, corrupt, detail) => {
    await base();
    expect(findViolations()).toEqual([]);
    await corrupt();
    const violations = findViolations().filter((violation) => violation.check === check);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.map((violation) => violation.detail).join("\n")).toMatch(detail);
    expect(() => assertDbConsistent()).toThrow(check);
    resetDb();
  });

  test("H-02: allowInconsistentDb opts out of the named check only", async () => {
    await base();
    sql("UPDATE SessionSet SET reps = -1 WHERE id = 1");
    sql("UPDATE SessionExercise SET feedback = ' '");
    allowInconsistentDb("reps");
    expect(() => assertDbConsistent()).toThrow(/feedback/);
    expect(() => assertDbConsistent()).not.toThrow(/reps/);
    allowInconsistentDb("feedback");
    expect(() => assertDbConsistent()).not.toThrow();
    resetDb();
  });
});

describe("randomness and factories", () => {
  test("H-08: the PRNG gives the same sequence for the same seed", () => {
    const draw = (seed: number) => {
      const random = createRandom(seed);
      return Array.from({ length: 20 }, () => random.next());
    };
    expect(draw(42)).toEqual(draw(42));
    expect(draw(42)).not.toEqual(draw(43));
    const random = createRandom(7);
    for (let i = 0; i < 500; i++) {
      const value = random.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      expect(random.int(3)).toBeLessThan(3);
    }
    expect(random.pick(["only"])).toBe("only");
    expect(random.weighted({ never: 0, always: 1 })).toBe("always");
  });

  test("H-09: createChain(3) gives a 3-version chain with only the tail active", async () => {
    const [root, middle, tail] = await createChain(3);
    expect(sql("SELECT id, parent_id, hidden FROM WorkoutPlan ORDER BY id")).toEqual([
      { id: root, parent_id: null, hidden: 1 },
      { id: middle, parent_id: root, hidden: 1 },
      { id: tail, parent_id: middle, hidden: 0 },
    ]);
  });

  test("H-09: trackSession stores exactly the given values and timestamps", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 2 }), ex("B", { sets: 1 })] }));
    const session = await trackSession(plan, {
      at: "2026-10-21T10:00:00.000Z",
      end: "2026-10-21T10:30:00.000Z",
      sets: [[{ reps: 5, weight: 60 }, 62.5], [{ reps: 9 }]],
      feedback: ["heavy"],
    });
    expect(sql("SELECT started_at, ended_at FROM Session WHERE id = ?", [session])).toEqual([
      { started_at: "2026-10-21T10:00:00.000Z", ended_at: "2026-10-21T10:30:00.000Z" },
    ]);
    expect(sessionSets(session)).toEqual([
      [1, 1, 5, 60],
      [1, 2, 8, 62.5],
      [2, 1, 9, 0],
    ]);
    expect(sessionFeedback(session)).toEqual(["heavy", null]);
  });

  test("H-09: end null leaves the session in progress", async () => {
    const plan = await createPlan(planInput());
    const session = await trackSession(plan, { at: "2026-10-21T10:00:00.000Z", end: null });
    expect(sql("SELECT ended_at FROM Session WHERE id = ?", [session])).toEqual([{ ended_at: null }]);
  });
});

describe("dialogs and the app", () => {
  test("H-05: a test that leaves an alert open fails with the alert's title", async () => {
    showDialog("Left open", "Nobody pressed anything");
    await expect(drainDialogs()).rejects.toThrow('The test left dialogs open: "Left open"');
    await expect(drainDialogs()).resolves.toBeUndefined();
  });

  test("H-05: renderApp('/') lands on /workouts showing 'No plans yet.'", async () => {
    await renderApp("/");
    expect(screen).toHavePathname("/workouts");
    expect(await screen.findByText("No plans yet.")).toBeOnTheScreen();
  });
});
