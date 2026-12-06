#!/usr/bin/env python3
"""Build a GymTracker test database with three plans and a realistic history.

usage: python3 scripts/make-test-db.py [output.db] [--today YYYY-MM-DD]

- Push: two sessions a week for about 14 months. Weights grow fast at first
  and flatten out (w = start + gain * (1 - e^(-t / tau))).
- Pull: steady linear growth, a three-month break, then a quick recovery:
  it restarts about 20% lighter and is back on its old trend within weeks.
- Legs: one session a week for three months with mild growth.

Each exercise keeps a working weight, as a lifter does: it rises one slider
step only once the trend has passed it, and never drifts back, except on a
rare off day (one lighter session) and after Pull's break.

The schema is read from src/db/schema.ts, so the file matches the app. Every
completed session holds every set of every exercise (R-DB-WEIGHT), session
times are UTC instants of an evening in Europe/Rome (R-DB-TIME), and no
session is left in progress. The random seed is fixed: the same command
always builds the same file.
"""
import argparse
import math
import os
import random
import re
import sqlite3
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROME = ZoneInfo("Europe/Rome")


def schema_sql() -> str:
    source = open(os.path.join(ROOT, "src/db/schema.ts")).read()
    return re.search(r"export const SCHEMA = `(.*?)`;", source, re.S).group(1)


def snap(weight: float, step: float) -> float:
    return round(round(weight / step) * step, 3)


def iso(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{moment.microsecond // 1000:03d}Z"


# name, tips, slider step, sets, reps, rest s, RIR
PLANS = {
    "Push": [
        ("Bench Press", "Shoulder blades back, feet planted.", 2.5, 4, 8, 150, 2),
        ("Overhead Press", "Glutes tight, bar over the mid-foot.", 2.5, 3, 8, 120, 2),
        ("Incline Dumbbell Press", None, 1.0, 3, 10, 90, 1),
        ("Triceps Pushdown", "Rope, open it at the bottom.", 1.25, 3, 12, 75, 1),
    ],
    "Pull": [
        ("Barbell Row", "Torso near parallel, pull to the belly.", 2.5, 4, 8, 150, 2),
        ("Lat Pulldown", "Chest up, elbows down and back.", 2.5, 3, 10, 120, 2),
        ("Seated Cable Row", None, 2.5, 3, 10, 90, 1),
        ("Barbell Curl", None, 1.25, 3, 10, 75, 1),
    ],
    "Legs": [
        ("Squat", "Brace, knees over the toes.", 2.5, 4, 6, 180, 2),
        ("Romanian Deadlift", "Hinge at the hips, bar close to the legs.", 2.5, 3, 8, 150, 2),
        ("Leg Press", None, 5.0, 3, 12, 120, 1),
        ("Calf Raise", None, 2.5, 4, 15, 60, 1),
    ],
}

FEEDBACK = [
    "Felt strong today.",
    "Bit tired, kept the form clean.",
    "Last set was a grind.",
    "Easy, go up next time.",
    "Elbow a bit sore, stayed light.",
]


def push_weight(start: float, gain: float, days: float) -> float:
    """Fast early gains that flatten out (tau about four months)."""
    return start + gain * (1 - math.exp(-days / 120))


def pull_weight(start: float, per_week: float, day: date, first: date, stop: date, back: date) -> float:
    """Linear growth, a break, then about 20% lighter and back on trend in four weeks."""
    if day <= stop:
        return start + per_week * (day - first).days / 7
    before = start + per_week * (stop - first).days / 7
    weeks_back = (day - back).days / 7
    if weeks_back < 4:
        # Restart 20% lighter and climb back to the old level in four weeks.
        return before * (0.8 + 0.2 * weeks_back / 4)
    # Then growth resumes on the old trend, a little slower.
    return before + per_week * 0.75 * (weeks_back - 4)


def legs_weight(start: float, per_week: float, days: float) -> float:
    return start + per_week * days / 7


def session_days(first: date, last: date, weekdays: set[int], rng: random.Random, skip: float) -> list[date]:
    days, day = [], first
    while day <= last:
        if day.weekday() in weekdays and rng.random() > skip:
            days.append(day)
        day += timedelta(days=1)
    return days


def build(path: str, today: date) -> None:
    rng = random.Random(20261206)
    if os.path.exists(path):
        os.remove(path)
    db = sqlite3.connect(path)
    db.executescript("PRAGMA foreign_keys = ON;" + schema_sql())

    exercise_ids: dict[str, int] = {}
    plan_rows: dict[str, list[tuple[int, tuple]]] = {}
    for title, exercises in PLANS.items():
        plan_id = db.execute("INSERT INTO WorkoutPlan (title, parent_id, hidden) VALUES (?, NULL, 0)", (title,)).lastrowid
        plan_rows[title] = []
        for position, spec in enumerate(exercises, start=1):
            name, tips, step, sets, reps, rest, rir = spec
            if name not in exercise_ids:
                exercise_ids[name] = db.execute(
                    "INSERT INTO Exercise (name, tips, slider_step) VALUES (?, ?, ?)", (name, tips, step)
                ).lastrowid
            wk_id = db.execute(
                "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs, rir)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (exercise_ids[name], plan_id, position, sets, reps, rest, rir),
            ).lastrowid
            plan_rows[title].append((wk_id, spec))
        plan_rows[title] = [(plan_id, None)] + plan_rows[title]

    # Push: Monday and Thursday, about 14 months, a few missed sessions.
    push_first = today - timedelta(days=430)
    push_days = session_days(push_first, today - timedelta(days=1), {0, 3}, rng, 0.08)
    push_curve = {"Bench Press": (50, 37.5), "Overhead Press": (30, 20), "Incline Dumbbell Press": (16, 14), "Triceps Pushdown": (20, 17.5)}

    # Pull: Tuesday and Friday; steady growth, a break of about three months, then back.
    pull_first = today - timedelta(days=330)
    pull_stop = pull_first + timedelta(days=150)
    pull_back = pull_stop + timedelta(days=95)
    pull_days = [d for d in session_days(pull_first, today - timedelta(days=1), {1, 4}, rng, 0.05) if d <= pull_stop or d >= pull_back]
    pull_line = {"Barbell Row": (40, 1.25), "Lat Pulldown": (35, 1.0), "Seated Cable Row": (35, 1.0), "Barbell Curl": (15, 0.4)}

    # Legs: Wednesday, the last three months.
    legs_first = today - timedelta(days=90)
    legs_days = session_days(legs_first, today - timedelta(days=1), {2}, rng, 0.1)
    legs_line = {"Squat": (60, 1.25), "Romanian Deadlift": (55, 1.0), "Leg Press": (120, 2.5), "Calf Raise": (50, 1.0)}

    def target(title: str, name: str, day: date) -> float:
        if title == "Push":
            start, gain = push_curve[name]
            return push_weight(start, gain, (day - push_first).days)
        if title == "Pull":
            start, per_week = pull_line[name]
            return pull_weight(start, per_week, day, pull_first, pull_stop, pull_back)
        start, per_week = legs_line[name]
        return legs_weight(start, per_week, (day - legs_first).days)

    # The working weight of each exercise, as a lifter keeps it: it goes up one
    # step only once the trend has passed it, and never drifts back down.
    working: dict[str, float] = {}

    def working_weight(name: str, trend: float, step: float) -> float:
        earned = math.floor(trend / step + 1e-9) * step
        current = working.get(name)
        if current is None or earned > current:
            current = earned
        elif earned < current - 2 * step:
            current = earned  # a real drop: back after a long break
        working[name] = current
        return snap(max(current, step), step)

    schedule = [(d, "Push") for d in push_days] + [(d, "Pull") for d in pull_days] + [(d, "Legs") for d in legs_days]
    for day, title in sorted(schedule):
        plan_id = plan_rows[title][0][0]
        start = datetime.combine(day, time(18, rng.randrange(0, 50)), ROME)
        bad_day = rng.random() < 0.03
        minutes = rng.uniform(8, 12)  # warm-up
        session_id = db.execute(
            "INSERT INTO Session (workout_id, started_at, ended_at) VALUES (?, ?, NULL)", (plan_id, iso(start))
        ).lastrowid
        for wk_id, (name, _tips, step, sets, reps, rest, rir) in plan_rows[title][1:]:
            feedback = rng.choice(FEEDBACK) if rng.random() < 0.12 else None
            sess_ex = db.execute(
                "INSERT INTO SessionExercise (session_id, wk_ex_id, feedback) VALUES (?, ?, ?)", (session_id, wk_id, feedback)
            ).lastrowid
            # A little day-to-day jitter only moves when an increase comes.
            top = working_weight(name, target(title, name, day) + rng.gauss(0, step * 0.15), step)
            if bad_day:
                top = snap(max(top - step, step), step)  # one lighter session; the working weight stays
            for set_idx in range(1, sets + 1):
                done = reps - (rng.random() < 0.25 * set_idx / sets) - (1 if bad_day and set_idx == sets else 0)
                weight = top if set_idx < sets or rng.random() < 0.85 else snap(top - step, step)
                db.execute(
                    "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (?, ?, ?, ?)",
                    (sess_ex, set_idx, max(done, 1), weight),
                )
                minutes += (rest + 60) / 60
        end = start + timedelta(minutes=minutes + rng.uniform(3, 10))
        db.execute("UPDATE Session SET ended_at = ? WHERE id = ?", (iso(end), session_id))

    db.commit()
    assert db.execute("PRAGMA foreign_key_check").fetchall() == []
    assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    for title in PLANS:
        n, first, last = db.execute(
            "SELECT COUNT(*), MIN(started_at), MAX(started_at) FROM Session s JOIN WorkoutPlan p ON p.id = s.workout_id WHERE p.title = ?",
            (title,),
        ).fetchone()
        print(f"{title}: {n} sessions, {first[:10]} .. {last[:10]}")
    db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("output", nargs="?", default=os.path.join(ROOT, "test-data", "gymtracker-test.db"))
    parser.add_argument("--today", type=date.fromisoformat, default=date.today())
    args = parser.parse_args()
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    build(args.output, args.today)
    print(f"written {args.output}")
