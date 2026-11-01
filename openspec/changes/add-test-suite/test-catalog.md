# Test catalogue

Every test case of the `add-test-suite` change, in plain language, with the reason it exists. Rule ids refer to `guidelines/SPEC-LLM-v2.md`. `tasks.md` points at the sections below; apply turns each entry into one or more Jest tests whose title starts with the entry id and its rule ids (for example `SD-05 R-PLAN-DEFERRED: cascade stops at the first ancestor with a session`).

Tags:
- **[KB-n]** known bug: the test asserts the *correct* behaviour and is a `test.failing` until fixed (register in §9).
- **[SG-n]** spec gap: the test pins current behaviour that the spec allows but may be unintended (register in §9).
- **[probable]** found by reading the code, not yet reproduced. If the `test.failing` passes on its first run, the bug does not exist: turn it into a normal test and drop the register entry.
- **[async]** written so it keeps its meaning once the DB layer becomes asynchronous (§2.5).
- **[device]** cannot be observed under Jest; listed in §8 for a manual check.

Writing rules that apply to every entry:
- Service and DB tests are `async` and `await` every call, even though the calls are synchronous today (§2.5).
- Rejections use `expectRejectedUnchanged`, so "throws" always also means "nothing changed".
- The global `afterEach` runs the consistency checker and `drainDialogs`; a test never has to repeat those checks unless it is multi-step.
- Two sessions started in the same test need distinct instants (`at(...)` or a clock advance): session timer keys and graph points are keyed by start time.

---

## 1. Harness self-tests (H)

- **H-01** Two consecutive tests both start with all six tables empty. *Why:* results must not depend on test order.
- **H-02** For each consistency check, a database corrupted in exactly that way makes the checker name the violation and the row ids. *Why:* a checker that never fails gives false confidence to every other test.
- **H-03** `failOn('SessionSet','INSERT','NEW.set_idx = 2')` aborts only the second insert. *Why:* the atomicity tests depend on failing exactly the nth write.
- **H-04** `recordWrites` logs table, operation, row id and changed columns, and logs nothing for a read. *Why:* the "only changed values are written" rules are checked against this log.
- **H-05** A test that leaves an alert open fails with the alert's title. *Why:* an unexpected error dialog must never pass silently.
- **H-06** Global setup fails fast unless the locale formats day-first and 24 h. *Why:* every display-string assertion depends on it.
- **H-07** The strict-bind adapter throws on binding `undefined`, `Infinity`, `-Infinity`, a boolean or an object, and fails the test on a `NaN` bind unless the test called `allowNaNBind()`. *Why:* this is the one boundary every UI value crosses on its way to SQLite, so garbage is caught there whatever path it took.
- **H-08** The PRNG gives the same sequence for the same seed. *Why:* randomized failures must be reproducible.
- **H-09** `createChain(3)` gives a 3-version chain with only the tail active; `trackSession` stores exactly the given values and timestamps. *Why:* every chain and history test builds on these factories.
- **H-10** Meta test: every `KB-n` has one register entry and at least one `test.failing`; every `SG-n` has an entry and a test; retired ids have neither. *Why:* keeps `guidelines/known bugs` and the suite in step.
- **H-14** Meta test: every catalogue entry (except `DV-*`) has a test whose title starts with its id; every test title starts with a catalogue id; no title uses an unknown id. *Why:* a failing test's title must lead to the reason it exists.
- **H-12** Every native fake imports and renders; `captureVolumeDown` arms and disarms the volume-key fake; `setAppState` reaches the listeners. *Why:* the UI tests drive the native-only behaviour through these.
- **H-13** Changing the time zone really changes the local offset, is restored afterwards, and an unknown zone fails loudly. *Why:* a platform that ignored `TZ` would make every locality test pass vacuously.
- **H-11** Meta test: every `R-DB-*`, `R-INV-*`, `R-PLAN-*` and `R-SES-*` id of SPEC-LLM-v2 §1–§2 appears in some test title; removing one makes it fail naming the id. *Why:* data rules are the riskiest, so none may go untested.

## 2. DB layer

### 2.1 Adapter contract (DB-A)
Pins the expo-sqlite semantics the services rely on, so the `node:sqlite` adapter cannot drift silently.

- **DB-A01** `runSync` on an INSERT returns the new rowid. *Why:* every insert in the services uses it.
- **DB-A02** `runSync` on an UPDATE or DELETE returns the connection's previous insert rowid, not 0 (characterization; check against expo-sqlite during apply and fix the `client.ts` comment). *Why:* the comment and the original proposal both assumed 0; nothing may depend on either.
- **DB-A03** `getFirstSync` returns `null` when no row matches. *Why:* every "does not exist" check relies on it.
- **DB-A04** Rows come back as plain objects. *Why:* `node:sqlite` returns null-prototype objects, which break `toEqual`.
- **DB-A05** A REAL column round-trips 62.123 exactly; an INTEGER column returns a JS number. *Why:* weights and counts are compared exactly.
- **DB-A06** `withTransactionSync` commits on return, and rolls back and rethrows on throw. *Why:* the base of all atomicity.
- **DB-A07** A `NaN` bind is stored as NULL (as in expo-sqlite): a NOT NULL insert fails, a nullable column gets NULL. *Why:* explains the strict-bind guard (H-07) and pins the native behaviour.
- **DB-A08** `-0` bound into a REAL column reads back as `0`: REAL affinity stores a zero as an integer (`sqlite3RealSameAsInt`, the same in the SQLite that expo-sqlite bundles). *Why:* a `-0` weight cannot reach the database, which retires SG-12.

### 2.2 Client (DB-C)
- **DB-C01** `getDb()` opens one handle, runs the migration once and has `foreign_keys = 1`. *Why:* foreign keys are per connection and off by default.
- **DB-C02** `transaction` returns the callback's value and commits. *Why:* services return ids from inside transactions.
- **DB-C03** A throw rolls back every statement of the callback and rethrows the same error. *Why:* the UI shows that error's message.
- **DB-C04** A nested `transaction` joins the outer one; an uncaught inner throw rolls back everything. *Why:* `deletePlan` and `deleteSession` call `runDeferredHardDelete`, which opens its own transaction.
- **DB-C05** An inner throw that the outer callback catches does **not** undo the inner writes (no savepoints; characterization). *Why:* a future service that catches and continues would leave partial writes; an async rewrite that adds savepoints must change this on purpose.
- **DB-C06** A Promise-returning callback throws "must be synchronous" and is rolled back. *Why:* protects against an accidental `async` callback before the async migration.
- **DB-C07** After a throw, the depth counter is back to 0: the next top-level transaction commits on its own. *Why:* a leaked depth would make every later write join a dead transaction.

### 2.3 Repositories (DB-R)
- **DB-R01** `insertRow` inserts exactly the given columns and returns the id. *Why:* the generic insert builds SQL from object keys.
- **DB-R02** `getRow` returns `null` for a missing id. *Why:* the base of every existence check.
- **DB-R03** `updateRow` skips `undefined` fields; an empty patch issues no SQL (via `recordWrites`). *Why:* "only changed values are written" (R-SESS-4) relies on it.
- **DB-R04** `updateRow` writes NULL for a `null` value in a nullable column (feedback, tips). *Why:* that is how feedback and tips are cleared.
- **DB-R05** `updateRow` with `null` on a NOT NULL column throws, and inside a transaction everything rolls back. *Why:* a UI null that slipped through must fail loudly, not half-write.
- **DB-R06** Deleting a plan that a session references fails on the foreign key. *Why:* the database itself refuses to orphan history.
- **DB-R07** `getPlanWithExercises` returns rows in position order with name and tips, `null` for a missing plan, and `[]` for a plan with no exercises. *Why:* plans with no exercises exist in data written before KB-1 is fixed.
- **DB-R08** `getSessionWithSets` returns exercises in plan position order and sets in `set_idx` order even when inserted out of order. *Why:* Replay and tracking rely on that order.
- **DB-R09** A type test (`@ts-expect-error`) shows a table name outside the fixed union does not compile. *Why:* table names are interpolated into SQL.

### 2.4 Schema (DB-S)
- **DB-S01** The unique `parent_id` index rejects a second child (R-INV-1). *Why:* the last line of defence for the chain shape.
- **DB-S02** `UNIQUE(workout_id, position)` rejects a duplicate position. *Why:* plan order must be unambiguous.
- **DB-S03** Each NOT NULL column rejects NULL (one table-driven test). *Why:* proves the schema still matches `db_schema`.
- **DB-S04** Foreign keys reject a `WorkoutExercise` for a missing plan, a `Session` for a missing plan and a `SessionSet` for a missing `SessionExercise`. *Why:* orphans would break every join.
- **DB-S05** Running `SCHEMA` twice keeps existing data. *Why:* the migration runs on every app start.
- **DB-S06** Several plans with `parent_id` NULL are allowed (many roots). *Why:* a change to the index semantics would make the second chain impossible.
- **DB-S07** Duplicate `set_idx` values are possible at the DB level (characterization). *Why:* the consistency checker is the only guard; this documents that.

### 2.5 Async readiness (DB-X) [async]
They pass trivially while everything is synchronous. Once the service layer is async, they become the regression guard for interleaving.

- **DB-X01** Two concurrent `startSession` calls (`Promise.all`) create exactly one in-progress session; the other is rejected (R-INV-4). *Why:* with async, both calls can pass the "nothing in progress" check before either inserts.
- **DB-X02** Two concurrent `modifyPlan` calls on the same tail give one clone and one rejection, and R-INV-1 holds. *Why:* the unique index must not be the only thing preventing a forked chain.
- **DB-X03** A failing transaction does not roll back writes of an unrelated operation that ran while it was pending. *Why:* the module-level depth counter would make the unrelated call *join* the failing transaction.
- **DB-X04** `deletePlan` concurrent with `startSession` on the same plan ends as "hidden with a session" or "deleted, start rejected", never a session on a deleted plan. *Why:* soft vs hard delete is decided from a session count read inside the transaction.
- **DB-X05** `completeSession` concurrent with `deleteSession` on the same session ends in one of the two states, never an error leaving partial rows. *Why:* the Resume card and the tracking screen can both act on the session.
- **DB-X06** Every connection the client uses reports `foreign_keys = 1`. *Why:* an async pool may open more than one connection, and the pragma is per connection.

## 3. Service layer

### 3.1 Create and validation (SV) — R-PLAN-CREATE, R-PLAN-VALIDATE
- **SV-01** A created plan is an active root with `parent_id` NULL and exercises at positions 1..n in the given order. *Why:* the definition of a chain root.
- **SV-02** Title and names are trimmed of spaces, tabs, newlines and NBSP. *Why:* name identity is matched on the trimmed text.
- **SV-03** Blank or whitespace tips are stored as NULL; other tips are stored verbatim, surrounding spaces included. *Why:* "no tips" must have one representation.
- **SV-04** A blank title (`""`, `"  "`, `"\n\t"`) is rejected with its exact message. *Why:* the screen shows the service message as is.
- **SV-05** An empty exercise list is rejected on create [KB-1 until `enforce-nonempty-plan-in-service` lands]. *Why:* R-LAYER-2: the service, not the form, is the authority.
- **SV-06** A blank name is rejected, and the message names the 1-based exercise. *Why:* the user must find the bad row.
- **SV-07** Sets or reps of `0`, `-1`, `1.5`, `NaN`, `Infinity`, `-Infinity`, `null` or the string `"3"` (all cast) are rejected. *Why:* JavaScript callers can pass anything; a string must not slip through as a number.
- **SV-08** Rest of `-1`, `1.5`, `NaN` or `Infinity` is rejected; `0` is accepted; `-0` is stored as 0. *Why:* rest 0 is a legitimate "no rest".
- **SV-09** With several invalid exercises, the first one is reported. *Why:* stable messages.
- **SV-10** An input invalid at exercise 3 of 5 writes nothing, not even `Exercise` rows for exercises 1–2. *Why:* validation must run before any insert.
- **SV-11** Sets of 1000 are accepted, and starting the plan creates 1000 set rows [SG-7]. *Why:* there is no upper bound; a typo like 1000000 would freeze the start.
- **SV-12** A name of only a zero-width space (`​`) is accepted [SG-8]. *Why:* `trim()` does not remove it, so a name that looks blank is stored.
- **SV-13** An existing `Exercise` row is reused by exact trimmed name; a new name inserts a row. *Why:* R-DB-EXERCISE identity by name.
- **SV-14** The same new name twice in one create gives one `Exercise` row used by both positions; the second block's tips win [SG-3]. *Why:* identity merges within one plan.
- **SV-15** Two plans with the same title are two independent chains. *Why:* nothing may deduplicate by title.
- **SV-16** A 1000-character title, emoji, right-to-left text and SQL-like strings (`'); DROP TABLE WorkoutPlan;--`) round-trip exactly, with every table intact. *Why:* parameterized SQL and no hidden truncation.

### 3.2 Modify (SM) — R-PLAN-MODIFY
- **SM-01** A title-only change keeps the id and writes only `WorkoutPlan.title`. *Why:* no version for cosmetic edits.
- **SM-02** A title differing only by surrounding whitespace writes nothing. *Why:* trimming must not create spurious writes.
- **SM-03** A tips-only change keeps the id and updates the `Exercise` row; no clone. *Why:* tips are not versioned.
- **SM-04** Identical input writes nothing (`recordWrites`). *Why:* saving an untouched form must be a no-op.
- **SM-05** Each of the following clones on its own: a reorder, a changed sets, reps or rest, an added exercise, a removed exercise and a rename. The clone has `parent_id` = the original and is active; the original is hidden; the original's exercises and sessions are unchanged. *Why:* every list change listed in R-PLAN-MODIFY.
- **SM-06** Clone exercises keep their `exercise_id` by name; a new name gets a new id. *Why:* history must follow the exercise across versions.
- **SM-07** Service contract on tips: `undefined` keeps the stored tips; `null` or `""` clears them. *Why:* the KB-2 fix depends on this contract.
- **SM-08** Modifying a hidden plan, a plan with a child, a missing plan or a `NaN` id is rejected unchanged. *Why:* only the active tail can change.
- **SM-09** Four successive edits build a 5-version chain whose tail is the only active plan. *Why:* long chains exercise the recursive CTE.
- **SM-10** A list change together with a tips change clones *and* updates the shared tips, so the archived version also shows the new tips. *Why:* R-DB-EXERCISE; surprising, so pinned.
- **SM-11** An empty list on modify is rejected; the plan keeps its exercises and no clone is created [KB-1 until fixed]. *Why:* an empty clone would make an untrackable plan.
- **SM-12** A failed validation on modify leaves the original active and creates no clone. *Why:* the validation runs before the transaction.

### 3.3 Name resolution (SN) — R-DB-EXERCISE, R-PLAN-MODIFY
- **SN-01** `Squat` → `squat` is a rename: it clones, creates a new `Exercise` row and seeds restart [SG-2]. *Why:* SQLite `=` is case-sensitive; users may not expect that.
- **SN-02** `" Squat "` is the same exercise as `Squat`: no clone. *Why:* trimming happens before matching.
- **SN-03** `"Bench  press"` (two spaces) is a different exercise from `"Bench press"` [SG-2]. *Why:* internal whitespace is not normalized.
- **SN-04** `Développé` in NFC and in NFD are different exercises [SG-2]. *Why:* keyboards can produce either form.
- **SN-05** Rename `Squat` → `Squats`, track, then rename back to `Squat`: the old row is reused and the chain's older `Squat` history and seeds return. *Why:* the lookup by name is global, not per version.
- **SN-06** Renaming to a name used only in another chain reuses that row (and its tips), but this chain's history for it starts empty. *Why:* identity is global, history is chain-scoped (R-SES-HISTORY).
- **SN-07** Adding an exercise with tips that already exists in chain B overwrites B's tips. *Why:* R-DB-EXERCISE; easy to break by accident, so pinned as normal behaviour.
- **SN-08** A tips edit in chain A shows in chain B's view and tracking (formerly SG-2, now normative). *Why:* R-DB-EXERCISE.
- **SN-09** When two `Exercise` rows share a name (inserted directly), the one with the lowest id is used. *Why:* deterministic resolution (`ORDER BY id`).
- **SN-10** The plan's own row wins over another row with the same name and a lower id. *Why:* chain identity must stay stable even with duplicate rows.
- **SN-11** The same name twice in one plan with different tips, through modify: one row, the last tips win [SG-3]. *Why:* shows the merge on the edit path too.
- **SN-12** Names containing `%`, `_` or `'` match literally. *Why:* guards a future switch to `LIKE` or `COLLATE NOCASE`.

### 3.4 Reactivate (SR) — R-PLAN-REACTIVATE
Kept in one file: `guidelines/fixme` plans to simplify reactivation, so these tests will be rewritten together.

- **SR-01** An archived tail with no child is un-hidden in place: same id, sessions kept, only `hidden` written. *Why:* the "no child" branch.
- **SR-02** An archived P with a child is cloned as the child of the current tail T, with P's title and exercises (`exercise_id`, position, sets, reps, rest). The clone is active and returned, T is hidden and P stays hidden. *Why:* the "has child" branch.
- **SR-03** A tail already archived by a delete stays hidden. *Why:* a second hide must not toggle it.
- **SR-04** Reactivate the root of a 3-version chain, then reactivate again from the new chain. *Why:* repeated clones keep R-INV-1/2.
- **SR-05** An active, missing or `NaN` id is rejected unchanged. *Why:* only archived plans can be reactivated.
- **SR-06** On a corrupt cycle (with `allowInconsistentDb`), the call is rejected and changes nothing; its message should be "chain is corrupt", but `undefined` reaches SQL first [KB-15]. *Why:* `chain[chain.length - 1]` is `undefined` there.
- **SR-07** The reactivated clone shows the *current* shared tips, not those at P's time. *Why:* tips are not versioned.
- **SR-08** The clone's first session seeds from the whole chain, P's sessions and T's included. *Why:* history stays chain-wide after reactivation.

### 3.5 Reads (SQ) — R-PLAN-MRU, R-PLAN-ESTIMATE
- **SQ-01** MRU order: latest *completed* `started_at` descending, ties by id, never-tracked plans last by id. *Why:* R-PLAN-MRU.
- **SQ-02** It is computed per version: a fresh clone has no "last tracked" date or estimate, even when its ancestors were tracked. *Why:* "computed per plan version".
- **SQ-03** Starting, recording and leaving a session in progress changes no card's position, date or estimate. *Why:* R-HOME-3.
- **SQ-04** Hidden plans are excluded. *Why:* home lists active plans only.
- **SQ-05** The estimate is the average of completed durations, null when there are none, ignoring in-progress sessions and unusable ones (ended before started). *Why:* R-PLAN-ESTIMATE; a clock change must not poison it.
- **SQ-06** `getPlanDetail` gives parent, `archived`, `canReactivateParent` and `hasChild` for root, middle and tail, active and archived; a missing plan gives null. *Why:* the view screen's controls are driven by these flags.
- **SQ-07** `sessionInProgress` returns id, plan id, title and start, also when the plan is hidden. *Why:* the Resume card must survive the plan's archival.
- **SQ-08** `getSessionReplay` returns plan order, set order and the exact stored values; a missing session gives null. *Why:* Replay is the only way to see recorded data.
- **SQ-09** A completed session whose `started_at` is in the future (clock set forward) stays first in MRU until another session is newer (characterization). *Why:* MRU uses stored instants, not the order of recording.

### 3.6 Deletion, soft vs hard (SD) — R-PLAN-DELETE, R-PLAN-DEFERRED, R-SES-DELETE, R-INV-3
- **SD-01** A tail with no sessions is hard-deleted with its `WorkoutExercise` rows; `Exercise` rows remain. *Why:* hard-delete branch.
- **SD-02** A tail with completed sessions is hidden, and every session, exercise and set row is kept. *Why:* history is never destroyed by a plan delete.
- **SD-03** A tail whose only session is in progress is hidden, not deleted. *Why:* an in-progress session counts as a session.
- **SD-04** Deleting a non-tail, a hidden plan or a missing plan is rejected unchanged. *Why:* only the active tail can be deleted.
- **SD-05** The cascade from a deleted tail removes every session-less hidden ancestor and stops at the first ancestor with a session, which becomes the hidden tail. *Why:* R-PLAN-DEFERRED.
- **SD-06** When no version has sessions, the whole chain is removed, root included. *Why:* the walk must reach the root.
- **SD-07** A tail with no sessions whose parent has sessions: the tail is deleted, and the parent becomes a hidden tail, absent from home but reachable from Progress; reactivating it un-hides it in place. *Why:* a chain with no active plan is a legitimate state.
- **SD-08** `runDeferredHardDelete` does nothing on a missing id, an active plan, a hidden plan with a child, or a hidden plan with a session (in progress included). *Why:* each stop condition of the walk.
- **SD-09** Rows of every other chain and every `Exercise` row are byte-identical before and after any delete. *Why:* a delete must stay inside its chain.
- **SD-10** `deleteSession` removes exactly its `SessionExercise` and `SessionSet` rows; other sessions of the same plan are untouched. *Why:* no orphan or collateral rows.
- **SD-11** Deleting the last session of an archived tail hard-deletes the plan, and the walk continues to session-less ancestors. *Why:* R-PLAN-DEFERRED after a session delete.
- **SD-12** Deleting the last session of a hidden middle version that has a child keeps the plan. *Why:* a child satisfies I1.
- **SD-13** With two sessions on an archived tail, the first delete keeps the plan and the second removes it. *Why:* the count must reach exactly zero.
- **SD-14** Discarding the in-progress session leaves `sessionInProgress()` null and runs the deferred delete. *Why:* discard is a delete (R-SES-DELETE).
- **SD-15** Deleting a missing session is rejected unchanged. *Why:* stale UI must not corrupt data.
- **SD-16** After the newest session is deleted, a new session may reuse its id, but its rows are fresh (no stale sets or feedback). *Why:* SQLite reuses the highest rowid.
- **SD-17** After the newest plan is hard-deleted, a new plan may reuse its id, and nothing of the old plan leaks (exercises, sessions). *Why:* navigation and caches are keyed by id.
- **SD-18** Deleting a session of an active plan never hides or deletes a plan. *Why:* an active plan stops the walk immediately.
- **SD-19** `Exercise` rows are never deleted, even when no plan uses them [SG-10]. *Why:* their tips come back when the name is reused (UI-C07).

### 3.7 Attacks on the plan chain with a session in progress (SC)
- **SC-01** Modify the tracked plan mid-session (it clones): the session stays on the original O, now hidden. `updateSet`, `setFeedback`, `getTrackingState(O)` and `completeSession` all still work, and the clone's next session seeds from it once completed. *Why:* the commonest mid-session edit.
- **SC-02** Modify twice mid-session (O → C1 → C2): O still holds the session; C1 is hidden with a child. *Why:* I1 holds through long edits.
- **SC-03** Modify (O → C), then delete C: C is hard-deleted, and the walk stops at O, which holds the session. O is now a hidden tail, the chain has no active plan, home does not list it, and `sessionInProgress()` still returns O. *Why:* the state most likely to confuse the UI.
- **SC-04** After SC-03, completing leaves O archived with a completed session, and reactivating O un-hides it in place. *Why:* the user can recover the plan.
- **SC-05** After SC-03, discarding hard-deletes O and continues up its ancestors; the chain may vanish completely. *Why:* the deferred walk must run from an in-progress discard too.
- **SC-06** O → C1 → C2 mid-session, then delete C2: C1 is removed (no session, child gone) and the walk stops at O. *Why:* a multi-step cascade with a session at the bottom.
- **SC-07** Delete the tracked tail mid-session: it is hidden. Then either complete (an archived plan with a completed session) or discard (hard-deleted by the walk). *Why:* both outcomes of R-PLAN-DELETE plus R-SES-DELETE.
- **SC-08** Reactivate an older P while tail T holds the session: T is hidden and keeps the session; completing works; discarding keeps T, which now has a child. *Why:* reactivation hides a plan that is being tracked.
- **SC-09** Starting the new clone while the original's session is in progress is rejected, and nothing is created. *Why:* R-INV-4 across versions.
- **SC-10** Starting the archived O that holds the in-progress session is rejected with the "in progress" message (that check runs first). *Why:* pins which message wins.
- **SC-11** A tips-only edit mid-session keeps the plan id; the tracking state shows the new tips and the timer shape is unchanged. *Why:* in-place edits must not disturb a running session.
- **SC-12** A title-only edit mid-session changes `sessionInProgress().planTitle`. *Why:* the Resume card shows the current title.
- **SC-13** Start, discard, start again on the same plan: the new session is clean and seeds only from completed history. *Why:* nothing of a discarded session may leak.
- **SC-14** Start A, complete, then start B. *Why:* the single-session rule releases on completion.
- **SC-15** `updateSet` on a completed session after its plan was archived or cloned still works. *Why:* Replay editing of old versions.

### 3.8 Session lifecycle (SS) — R-SES-START, R-SES-RECORD, R-SES-COMPLETE
- **SS-01** A start mirrors the plan: one session exercise per exercise in position order; sets 1..n with the target reps; `started_at` = now; `ended_at` NULL. *Why:* R-SES-START.
- **SS-02** A start is rejected while any session is in progress (same plan or another), and for an archived, missing or `NaN` plan. *Why:* R-INV-4 and active-only.
- **SS-03** `updateSet` with reps only, weight only, both, and `{}` (no write). *Why:* partial patches must not overwrite the other field.
- **SS-04** Weights are rounded to 3 decimals: 62.12345 → 62.123 and 0.0005 → 0.001. Expectations are computed with the same `Math.round` formula, never literal decimals near a tie. *Why:* R-DB-WEIGHT; binary floats make ties like 1.0005 unreliable.
- **SS-05** Weight 0 is accepted; `-0` is accepted and reads back as 0 (DB-A08). *Why:* 0 is a real recorded weight.
- **SS-06** Rejected unchanged, each with its message:
  - reps of `-1`, `1.5`, `NaN` or `null`
  - weights of `-0.1`, `NaN`, `Infinity` or `null`
  - positions of `0`, n+1, `1.5` or `NaN`
  - `setIdx` of `0` or n+1
  - an unknown session

  *Why:* every invalid value from any caller.
- **SS-07** A weight of `1e306` (finite) must be rejected or stored finite; today it is stored as `Infinity` [KB-6]. *Why:* `roundWeight` multiplies by 1000 and overflows, breaking R-DB-WEIGHT.
- **SS-08** `position` follows plan order, not insertion order. *Why:* screens address exercises by displayed index.
- **SS-09** `setFeedback` with `""`, `"  "`, `"\n"` or `null` stores NULL; text is stored exactly, surrounding spaces included; 10,000 characters are fine. *Why:* R-SES-RECORD's "empty" has one representation.
- **SS-10** `completeSession` sets `ended_at` = now; completing again (after advancing time) keeps the original; a missing session is rejected. *Why:* R-SES-COMPLETE.
- **SS-11** Complete after the clock moved back before `started_at`: `ended_at` must not be earlier than `started_at` [KB-12]. *Why:* a negative duration breaks estimates and day cards (R-DB-TIME).
- **SS-12** `getTrackingState`:
  - a missing plan gives null
  - the plan's own in-progress values are overlaid
  - another plan's in-progress session gives the fresh state
  - slider bounds come from the seed, not the current weight
  - `hasHistory`, `seed`, `isLast`, `restSecs` and `targetReps` are correct
  - it works on an archived plan that holds the session

  *Why:* R-TRK-1 data.
- **SS-13** `getTrackingState` for a clone whose chain's in-progress session sits on an older version gives the fresh state, not that session. *Why:* tracking is routed by plan id; the Resume card must target the session's own version.

### 3.9 Data from previous sessions (SH) — R-SES-SEED, R-SES-FEEDBACK, R-SES-HISTORY
- **SH-01** Each set's seed comes from the most recent completed session that has that set index. *Why:* R-SES-SEED.
- **SH-02** A set added later (set 4 of 4 after a 3-set history) starts at 0 with no history. *Why:* "no such set → no seed".
- **SH-03** A 0 weight in the newest session wins over an older non-zero weight. *Why:* 0 is a recorded weight.
- **SH-04** An in-progress session never seeds. *Why:* only completed sessions.
- **SH-05** An older session supplies set 3 when the newest had only 2 sets. *Why:* the per-set-index lookup.
- **SH-06** Seeds cross versions of the chain. *Why:* history survives modify-as-clone.
- **SH-07** After a reorder (A, B → B, A), seeds follow the exercise, not the position. *Why:* matching is by `exercise_id`.
- **SH-08** Sets reduced 5 → 3 then back to 5: sets 4–5 seed from the older 5-set session. *Why:* history is not truncated by a smaller version.
- **SH-09** With equal `started_at`, the higher session id wins. *Why:* deterministic tie-break.
- **SH-10** Editing an *old* session in Replay does not change seeds unless that session is the newest. *Why:* "most recent" is by start time, not by edit time.
- **SH-11** The feedback prefill comes from the newest completed session containing the exercise, across versions. *Why:* R-SES-FEEDBACK.
- **SH-12** When that session's feedback is NULL, the prefill is NULL; older text is not brought back. *Why:* a cleared feedback stays cleared.
- **SH-13** When the newest session of the chain does not contain E (E removed, then re-added), seeds and feedback come from the older session that does. *Why:* "most recent session containing E".
- **SH-14** Nothing (seed, feedback, history) comes from another chain using the same `Exercise` row. *Why:* history is chain-scoped although identity is global.
- **SH-15** A renamed exercise has no seeds [SG-2]; renamed back, the seeds return (SN-05). *Why:* identity by exact name.
- **SH-16** The same exercise twice in one plan: both positions share seeds, and set 1 of position 1 takes position 2's set 1 of the newest session [SG-3]. *Why:* shows exactly how identities merge.
- **SH-17** `getExerciseHistory` returns every set of the completed sessions of all versions, oldest first, tagged with the plan version, 0 weights included, in-progress and other chains excluded. *Why:* R-SES-HISTORY feeds the graphs.
- **SH-18** A deleted session disappears from history and seeds. *Why:* no stale history after R-SES-DELETE.
- **SH-19** `lastWeightForSet` and `lastFeedbackForExercise` match what `startSession` seeded. *Why:* the screen and the start must agree.
- **SH-20** `getExerciseHistory` with a range built by `localDaysRange(from, to)`, over the ST time-zone table:
  - completed sessions on 31 Dec, 1 Jan, 31 Mar and 1 Apr with the range 1 Jan–31 Mar → only the 1 Jan and 31 Mar sets, oldest first
  - Rome: a session at 00:30 local on 1 Jan (31 Dec in the UTC text) is inside a range starting 1 Jan, and outside one ending 31 Dec
  - a session at 23:30 local on the range's last day is inside
  - without a range the result equals SH-17's, set for set

  *Why:* R-SES-HISTORY (optional range, local days, both included) and R-SES-DAY.
- **SH-21** `getLatestExerciseSessionStart(plan, exercise, A, B)`:
  - completed sessions with sets of the exercise 10, 40 and 100 days after A with B = A + 60 days → the day-40 start
  - the latest one in the window on an archived version is returned
  - a later session in the window with no set of the exercise is ignored → the earlier one
  - none in the window, or only a session in progress → null
  - the only session starting exactly at A → null; one starting exactly at B → returned
  - a session of another chain inside the window is ignored, even using the same `Exercise` row

  *Why:* R-SES-LATEST-IN-WINDOW, which ends each graph's window in R-SESS-3.
- **SH-22** `hasExerciseHistory`: true for sets on any version of the chain, whatever their date; false when the only sets are in a session in progress, only in another chain using the same `Exercise` row, or the plan does not exist. *Why:* R-SES-HAS-HISTORY separates "No recorded weights yet" from "… in this period" (R-SESS-3).

### 3.10 Date and time locality (ST) — R-DB-TIME, R-SES-DAY, R-SES-PROGRESS-READS
Run as a table over UTC, Europe/Rome, America/Los_Angeles, Asia/Kolkata (+5:30), Asia/Kathmandu (+5:45) and Pacific/Kiritimati (+14), unless the entry names one.

- **ST-01** Stored timestamps are UTC ISO strings ending in `Z`, fixed width, whatever the device time zone. *Why:* R-DB-TIME; text comparison must compare instants.
- **ST-02** Rome: a session at 00:30 local on 29 Oct (28 Oct 23:30Z) belongs to `2026-10-29`. *Why:* the spec's own example.
- **ST-03** Los Angeles: `2026-11-01T05:00Z` belongs to `2026-10-31` and is in the October month query, not November. *Why:* negative offsets move sessions to the previous day.
- **ST-04** Rome: `2026-10-31T23:30Z` is in November. *Why:* month bounds are local.
- **ST-05** Rome, 29 Mar 2026 (a 23 h day): sessions at 00:30, 01:59, 03:00 and 23:59 local all belong to 29 Mar. *Why:* the day range must cover the skipped hour.
- **ST-06** Rome, 25 Oct 2026 (a 25 h day): sessions at both 02:30s belong to 25 Oct. *Why:* the repeated hour must not leak into 24 or 26 Oct.
- **ST-07** Kolkata: 18:29Z on 28 Oct is 28 Oct 23:59 local; 18:30Z is 29 Oct. *Why:* half-hour offsets at the boundary.
- **ST-08** Kiritimati: 10:00Z on 28 Oct belongs to 29 Oct. *Why:* the largest offset.
- **ST-09** Changing the device time zone between writing and reading regroups the same instants by the new zone. *Why:* "uses the device's current local timezone".
- **ST-10** A session from 01:30 to 03:30 local on the spring-forward day lasts 1 hour. *Why:* durations use instants, not wall clock.
- **ST-11** `getDaySessions`: `2026-02-30` and `2026-13-01` give `[]`; `""`, `2026-1-5` and `2026-10-28T00` throw. *Why:* malformed vs non-existent dates.
- **ST-12** `getSessionDays` throws for years `-1`, `10000`, `1.5` and `NaN`, and months `0`, `13` and `1.5`; years 0–99 are valid. *Why:* the input contract.
- **ST-13** December 9999 lists its sessions [KB-14]. *Why:* its end bound serializes as `"+010000-…"`, which sorts before every `"9999-…"` value.
- **ST-14** A session that ended before it started (clock moved back, with `allowInconsistentDb('ended-before-started')`) has no duration, is ignored by the estimate, and shows on the day card without a duration [with KB-12]. *Why:* stored data from before the fix must still display.
- **ST-15** A session whose start is in the future shows on that future day in the calendar (characterization). *Why:* documents clock-skew behaviour.
- **ST-16** In-progress sessions are excluded from month days and day lists. *Why:* R-PROG-2b.
- **ST-17** Sessions on 29 Feb 2028 are found. *Why:* leap-day bounds.
- **ST-18** A session that starts at 23:50 and ends at 00:20 the next day belongs only to its start day. *Why:* R-SES-DAY uses the start.

### 3.11 Atomicity and random sequences (SA)
- **SA-01** With `failOn`, each of the following throws and leaves the snapshot unchanged:
  - the 3rd `SessionSet` insert of `startSession`
  - the 2nd `WorkoutExercise` insert of `createPlan`
  - the `hidden = 1` update of `modifyPlan` (clone path)
  - the tips update of `modifyPlan` (in-place path)
  - an `Exercise` insert for a new name inside `modifyPlan`
  - the ancestor delete inside `deletePlan`'s cascade
  - the tail-hide update of `reactivatePlan` (clone path)
  - the plan delete inside `deleteSession`'s deferred walk

  *Why:* every multi-row operation is all or nothing.
- **SA-02** A single-statement write (`updateSet`, `setFeedback`, `completeSession`) that fails leaves its row unchanged. *Why:* no partial UPDATE.
- **SA-03** 6 fixed seeds × 250 weighted random operations:
  - valid and invalid input
  - ids that exist, are archived, or are bogus
  - random clock advances
  - one time-zone change per run

  After every step the consistency check runs, and a step that threw left the snapshot unchanged. A failure reports seed, step and operation, and `TEST_SEEDS` overrides the seeds. Backward clock moves are excluded until KB-12 is fixed. *Why:* finds combinations nobody thought to write.

### 3.12 Layering (SL) — R-LAYER-1, R-LAYER-2
- **SL-01** Nothing under `src/app/`, `src/components/` or `src/hooks/` imports `@/db/*` (a static scan). *Why:* the services must stay the single seam the async migration replaces.
- **SL-02** Only `src/db/` and `src/services/` import `@/db/client`. *Why:* same reason, one level down.

## 4. From UI to DB (B)

### Plan form
- **B-01** Empty sets or reps (`Number("") = 0`) are rejected with the service message, and nothing is persisted. *Why:* the empty field is caught only because 0 is invalid.
- **B-02** An empty or whitespace rest field must be rejected; today it is saved as 0 seconds [KB-5]. *Why:* `Number("") === 0` is a valid rest, so the empty field passes silently.
- **B-03** `abc`, `2.5` and `-1` in sets, reps or rest are rejected. *Why:* the form sends `NaN` or fractions; the service is the authority.
- **B-04** `" 3 "`, `"3."` and `"+3"` give 3; `"1e1"` gives 10 and `"0x10"` gives 16 [SG-13]; `"٣"` (Arabic-Indic digit) is rejected. *Why:* `Number()` accepts more than a user would expect.
- **B-05** The title is sent untrimmed and the service trims it; a whitespace title is rejected. *Why:* trimming in one place only.
- **B-06** Blank tips are sent as `undefined`, so clearing tips in Edit does not clear them [KB-2]; a *new* exercise with blank tips is stored with NULL tips. *Why:* the two outcomes of the same mapping.
- **B-07** Names are trimmed before submit; a zero-width name passes [SG-8]. *Why:* see SV-12.
- **B-08** Saving with every row deleted shows "Add at least one exercise" (wording to match the service once KB-1 is fixed) and calls no service. *Why:* the courtesy check of R-CMP-FORM.

### Typed weight on the tracking screen
- **B-09** `"1,5"` → 1.5, `"62.5"` → 62.5 and `" 0 "` → 0 are written. `""`, `"abc"`, `"-1"`, `"1,5,5"` and `"Infinity"` write nothing and restore the label. *Why:* R-TRK-6.
- **B-10** `"1e3"` writes 1000 [SG-13]; `"1e306"` must not store `Infinity` [KB-6]. *Why:* exponent input reaches the overflow.
- **B-11** A typed 62.12345 is stored as 62.123, and after leaving and returning the label shows 62.123. *Why:* the screen keeps the unrounded value until it reloads.
- **B-12** A slider release with float noise (62.50000000001) is stored as 62.5. *Why:* step arithmetic in the slider is not exact.

### Replay edit
- **B-13** Reps of `""`, `" "`, `"1.5"`, `"-1"` or `"abc"` show "Invalid value" with the exact message, and nothing is written. *Why:* R-SESS-4.
- **B-14** Reps of `"1e1"`, `"0x5"`, `"+5"` and `" 5 "` are accepted [SG-13]. *Why:* same `Number()` parsing as the form.
- **B-15** Weight `"1,5"` → 1.5; `"62.5 kg"` is invalid; an untouched 62.123 is not reported as a change. *Why:* the unrounded draft must not create phantom writes.
- **B-16** Whitespace feedback becomes NULL; an unchanged NULL is not reported; text with surrounding spaces is stored verbatim. *Why:* R-SESS-4 "only changed values".

### Route parameters
- **B-17** `abc` as a plan or session id on view, edit, tracking and session detail shows each screen's not-found message and writes nothing (`allowNaNBind`, [SG-11]). *Why:* `Number("abc")` reaches SQL as `NaN`.
- **B-18** `" 7"`, `"7.0"`, `"0x7"` and `"7e0"` all open plan 7 [SG-11]. *Why:* non-canonical ids resolve; deep links can't be trusted to be canonical.
- **B-19** A malformed day (`/progress/day/abc`) shows "Could not load sessions" and the empty message; `/progress/day/2026-02-30` shows the empty message. *Why:* the service throws for the first and returns `[]` for the second.
- **B-20** A session route without `startedAt` shows no date header and no current-session dots; a wrong `startedAt` shows the wrong date [SG-9]. *Why:* the header and the dots come from the URL, not the database.
- **B-21** The strict-bind guard (H-07) is active for every UI test, so any `undefined` or non-finite value a screen sends fails the test. *Why:* one guard covers every path from UI to DB.

## 5. Pure units (U)

- **U-01** `updateAt` and `moveItem`: first ↔ last, same index, inputs never mutated. *Why:* used by every state update.
- **U-02** `dateKey` zero-pads. `localDateKey` follows the time zone. `localDayRange` returns null for a non-existent day and spans 23 h or 25 h on DST days. `localMonthRange` rolls December into January. Years 0–99 are kept. *Why:* the base of R-SES-DAY.
- **U-03** `formatFullDate` returns `""` for an invalid date. *Why:* screens fall back on it.
- **U-04** `formatMinutes`: 0 s → "≈ 1 min", 29 s → 1, 90 s → 2, 3600 s → 60, and a negative value → 1 (characterization). *Why:* N ≥ 1 (R-HOME-2).
- **U-05** `formatStartedAt`: today → "Started today at 14:32", another day → "Started 21 Oct, 14:32", another year has the year appended, and the label changes once the clock passes midnight. *Why:* R-CMP-RESUME content.
- **U-06** `formatWeight`: 62.5 → "62.5", 60 → "60", 0 → "0", `-0` → "0", 1.25 → "1.25", 1.125 → "1.125". Use exactly representable values: the original plan's `1.2345 → "1.235"` is unreliable because of float rounding. *Why:* up to 3 decimals, no trailing zeros.
- **U-07** `parseWeight` table:
  - `""` and `"  "` → null
  - `"abc"` → null
  - `"-1"` → null
  - `"0"` → 0
  - `" 2 "` → 2
  - `"1,5"` → 1.5
  - `"1,5,5"` → null
  - `"Infinity"` → null
  - `"1e3"` → 1000 and `"0x10"` → 16 [SG-13]

  *Why:* shared by tracking and Replay.
- **U-08** `sessionRoute` returns the pathname with `sessionId` and `startedAt` as strings. *Why:* the calendar and the day screen build links with it.
- **U-09** `canActOn` truth table:
  - only `idle` timers are actionable
  - any `running` or `ringing` timer blocks every timer
  - an unfinished timer in an earlier exercise or an earlier set blocks
  - `done` and `skipped` unblock
  - an out-of-range `e` or `i` → false

  *Why:* R-TRK-8.
- **U-10** `isFinished`, `anyTimer`, `silenced` (only `ringing` → `done`), `timersFit`, `idleTimers`, and the immutability of `withTimer` and `withSets`. *Why:* the timer state machine (R-TRK-7).
- **U-11** `outsideRange` bounds are inclusive (seed 60 → 30 and 90 are inside). `initialSeed`: without history → 0; a stored weight outside the range re-centres; one inside keeps the seed. `timerKeyFor` differs for the same id with a different `startedAt`. *Why:* R-TRK-4/6 and rowid reuse.
- **U-12** `sliderRange`: 60 → 30..90, 0 → 0..100, 0.5 → 0.25..0.75, 0.001 → 0.0005..0.0015. *Why:* R-TRK-4.
- **U-13** Chain helpers:
  - `placeholders(1 | 3)`
  - `getChild`
  - `getChainIds`: the same root → tail order from any member; `[]` for a missing plan; `[]` for a cycle
  - `getPlanSessions` order with ties by id
  - `countPlanSessions`
  - `sessionDurationSeconds`: null in progress, unparsable or negative
  - `estimateDurationSeconds`

  *Why:* every service builds on them.
- **U-14** `slotTops`, `listHeight` (0, 1 or n rows), `measuredHeights` (null until every height is known), and `reorderOffsets` for variable heights moving up and down, reproducing `moveItem`'s layout. *Why:* R-CREATE-2 reorder math.
- **U-15** `placeTooltips`:
  - above by default; below when preferred
  - switches side when it doesn't fit
  - pins to the side with more room
  - clamps horizontally at both edges
  - a plot shorter than the block pins to the top
  - a 2-tooltip stack has the stacked height

  *Why:* R-CMP-GRAPH-7 "entirely inside the plot area".
- **U-16** `aggregateHistory`: one point per `version@start`, a running average, the max, the `own` flag, 0 weights counted. Two sessions on the same version with an identical `started_at` merge (characterization, a trap for tests). *Why:* R-CMP-GRAPH-1.
- **U-17** `monthGrid`:
  - leading blanks with Monday first
  - a month starting on Monday (no blanks) and on Sunday (6 blanks)
  - February 2028
  - rows padded to 7

  *Why:* R-CMP-CALENDAR.
- **U-18** `toDraft` and `diff`:
  - unchanged → no changes (the weight is unrounded)
  - only changed fields are reported
  - blank or invalid values → the exact message
  - whitespace feedback → null
  - an unchanged null feedback is not reported

  *Why:* R-SESS-4.
- **U-19** `layoutTimeline(times, { cut, cutMinDays })` (`cutMinDays` defaults to `CUT_MIN_DAYS`):
  - days 0, 1, 2 and 10 → x = 0, 0.1, 0.2, 1, no cut
  - weekly sessions with one 90-day gap → that gap is cut and as wide as a weekly gap; the other gaps keep their spacing
  - a 21-day gap in a weekly rhythm is not cut (limit max(14, 28))
  - a 2-day rhythm: a 10-day gap is not cut (≤ 14), a 40-day gap is cut to 2 days
  - a 2-day rhythm with `cutMinDays: 7`: the 10-day gap is cut to 2 days (> max(7, 8)); a 7-day gap is not, as `CUT_FACTOR` still applies
  - every value of `CUT_MIN_OPTIONS` (7, 14, 30, 60) gives no cut with three sessions or fewer
  - gaps of a few hours → the typical gap is that median, with no floor: a 5-day gap is not cut (≤ 14), a 20-day gap is cut to one median gap, as wide as its neighbours
  - a ~40-day rhythm has no cut
  - three sessions or fewer never cut, whatever the gaps (e.g. 1 and 365 days)
  - an even number of gaps uses the mean of the two middle ones
  - the limit is strict: weekly sessions with a 28-day gap are not cut, with a 29-day gap the gap is cut (limit max(14, 28)); with `cutMinDays: 30` the 29-day gap is not cut
  - four sessions (three gaps) is the smallest timeline that can cut: gaps of 7, 90 and 7 days → `cuts` = `[1]`
  - the first gap and the last gap can be cut (`cuts` = `[0]`, and the last index), not only inner ones
  - several long gaps are all cut, `cuts` ascending: weekly gaps with two 90-day pauses → both listed, each as wide as a weekly gap
  - `cut: false` lays every gap at its true width and returns no cut
  - one session, or every session at the same instant → every x = 0.5; no sessions → `[]`
  - x is non-decreasing, starts at exactly 0 and ends at exactly 1 otherwise

  *Why:* R-CMP-GRAPH-10 and R-CMP-GRAPH-11 (cut rule, constants `CUT_MIN_DAYS` and `CUT_FACTOR`).
- **U-20** `nearestIndex(x, fraction)`: the nearest position on uneven spacing; an exact tie → the later index; several sessions at the same x → the last; one position → 0; a fraction below 0 → 0 and above 1 → the last. *Why:* R-CMP-GRAPH-7 (horizontally nearest, the more recent on a tie) and R-CMP-GRAPH-9 (drag uses the same lookup).
- **U-21** Range helpers, over the ST time-zone table:
  - `addMonths`: 31 Aug 2026 − 6 → 28 Feb 2026; 31 Aug 2028 − 6 → 29 Feb 2028; 15 Oct 2026 − 6 → 15 Apr 2026; 15 Jun 2026 − 6 → 15 Dec 2025; 30 Nov 2026 + 3 → 28 Feb 2027; the time of day is kept
  - `lookaheadEnd(date, months)` is exactly the midpoint of `date` and `addMonths(date, months)`, and so lands mid-day when the span is an odd number of days: 15 Jun 2026 12:00 in UTC + 6 → 15 Sep 00:00, + 2 → 16 Jul 00:00, + 1 → 30 Jun 12:00
  - `startOfLocalDay` returns local midnight of the same local day
  - `localDaysRange(from, to)` runs from local midnight of `from` to the local midnight after `to`, also across a DST change

  *Why:* R-SESS-3 (each graph's window: as wide as the budget, day of month clamped, looking half the budget ahead).
- **U-22** `weightAxis(lowestAverage, heaviest)`:
  - `min`: 62 → 60, 61.25 → 60, 60 → 55, 59.9999999 → 55 (rounded to 3 decimals first, so it counts as 60), 5 → 0, 3 → 0, 0 → 0
  - `max`: 53.75 → 55, 50 → 55, 4.99 → 5, 0 → 5, 5 → 10
  - `min < max` for every pair, including an all-zero exercise (0, 0 → 0 and 5)

  *Why:* R-CMP-GRAPH-3. The component test C-G04 then only has to show the axis labels.
- **U-23** `expireTimers(timers, at, silent)`:
  - a running timer with `endsAt <= at` expires, the boundary included; a later one stays running
  - on a live tick it rings, with `silent` it goes straight to done
  - `expired` lists `[e, i]` in screen order across exercises
  - idle, ringing, done and skipped timers never expire, and the input is not mutated

  *Why:* R-TRK-10/11: which timers finish at a tick, and whether they ring.
- **U-24** `weightChange(data, e, i, weight)`:
  - the first change of set 1 without history cascades the value to the sets without history below it, skipping those with history, and sets `cascaded`
  - `writes` always holds the entered set, and a cascaded set only when its weight changes
  - a second change of set 1 touches only set 1; so does set 1 with history, and any set below it
  - only the exercise changed is touched, each exercise cascading on its own
  - outside the slider range the centre moves to the weight (bounds inclusive: inside keeps it), and a cascade carries the centre with it
  - the input is not mutated

  *Why:* R-TRK-4/5/6. The screen tests (UI-T) drive these through the UI; this covers every combination directly.

## 6. Components (C)

### Dialog (C-D) — R-NAV-4, R-CMP-DIALOG
- **C-D01** `showDialog` defaults to a single OK. *Why:* the default for messages.
- **C-D02** Dialogs queue first in, first out: a second appears after the first closes. *Why:* two errors in one action must both be seen.
- **C-D03** A button runs its `onPress` and closes. *Why:* basic contract.
- **C-D04** A button that opens another dialog replaces the current one, with no empty frame in between. *Why:* R-NAV-4 "replaces the current one".
- **C-D05** A backdrop tap and Android back both run the cancel button's action, or nothing without one. *Why:* R-NAV-4.
- **C-D06** A tap on the surface does not close. *Why:* R-NAV-4.
- **C-D07** Destructive buttons use the destructive colour in light and dark. *Why:* R-NAV-4.
- **C-D08** `showConfirm` puts Cancel first. *Why:* consistent placement prevents mis-taps.
- **C-D09** `attempt` returns true or false and shows the error message under the given title; a thrown non-`Error` value (a string) still shows a readable message (characterization). *Why:* every screen routes errors through it.
- **C-D10** Pressing a dialog button twice quickly runs its action once; with another dialog queued, the second press must not run it again or close that dialog [KB-16, probable]. *Why:* a double-tapped Delete or Discard must not act twice.

### Plan form (C-F) — R-CREATE-1/2, R-CMP-FORM
- **C-F01** The form starts with one blank row; "Add exercise" and "Delete exercise" add and remove rows. *Why:* R-CREATE-1.
- **C-F02** Field mapping: the title as typed, names trimmed, numbers through `Number`. *Why:* the boundary of §4.
- **C-F03** An `onSubmit` throw shows "Could not save plan" with its message, and the form keeps its values. *Why:* the user must not lose input on an error.
- **C-F04** A drag through the row callbacks and `onLayout` heights moves rows up and down; `onSubmit` receives the new order; heights move with their rows; every row shows its own values after the move. *Why:* R-CREATE-2; rows are keyed by index, so values could stay behind.
- **C-F05** Add and delete are ignored while a drag is in flight. *Why:* the slot math assumes a stable list.
- **C-F06** A drag before all heights are measured, or a release without movement, does not reorder. *Why:* avoids NaN slots and accidental moves.

### Tracking set row and exercise card (C-S) — R-TRK-2/3/4/6/13, R-CMP-SLIDER
- **C-S01** The row shows "Set N" and "N reps"; "Fewer reps" is disabled at 0; +/− call `onRepsChange(±1)`. *Why:* R-TRK-3.
- **C-S02** Slider props: min, max, step 0.5, the value clamped into range, and a non-finite value → min. *Why:* R-TRK-4.
- **C-S03** While sliding, the label shows the live value; on release, `onWeightChange` is called exactly once. *Why:* the weight is recorded on release only.
- **C-S04** Tapping the label opens an input prefilled with the formatted weight; submit plus blur reports a valid value once; invalid input reports nothing and restores the label. *Why:* R-TRK-6.
- **C-S05** Exercise card: tips appear once when present; a timer follows every set; typing calls `onFeedbackChange`, end-editing calls `onFeedbackCommit`; "Clear" is disabled when empty and calls `onFeedbackClear`. *Why:* R-TRK-2/13.

### Rest timer (C-T) — R-TRK-9, R-CMP-TIMER
- **C-T01** Idle: "Skip" and "Rest" are enabled only when `canAct`, and the clock shows the full `m:ss`. *Why:* R-TRK-8/9.
- **C-T02** Running: "Resting"; the clock rounds remaining seconds up (61 s → "1:01", 0.2 s → "0:01"). *Why:* never show 0:00 while time remains.
- **C-T03** Ringing: "Stop" calls `onStop`, with a full red bar. *Why:* R-TRK-9.
- **C-T04** Done and skipped: "Done" / "Skipped" with a full green bar. *Why:* R-TRK-9.
- **C-T05** Rest 0 shows "0:00"; 3600 s shows "60:00"; the clock is never negative. *Why:* boundary rest values.

### Replay view (C-R) — R-SESS-2/4/6
- **C-R01** Read-only lines read `Set 1 · 8 reps · 62.5 kg`, with `0 kg` for 0 and up to 3 decimals; feedback appears only when non-empty. *Why:* R-SESS-2.
- **C-R02** Edit shows inputs labelled in kg; the steppers floor at 0; − on invalid reps text gives 0. *Why:* R-SESS-2/4.
- **C-R03** Save with an invalid value shows "Invalid value" with the exact message, stays in edit mode and doesn't call `onSave`. *Why:* R-SESS-4.
- **C-R04** A valid edit calls `onSave` with only the changed values and returns to read-only; `onSave` throwing shows "Could not save session" and stays in edit mode. *Why:* R-SESS-4.
- **C-R05** Cancel discards the draft. *Why:* R-SESS-4.
- **C-R06** "Delete" sits left of Edit in the destructive colour, only while read-only; it is hidden in edit mode. *Why:* R-SESS-6.

### Progress graph (C-G) — R-CMP-GRAPH-1..13

The graph measures its width from `onLayout`, so each test fires it with a fixed width before looking at the SVG. Cut lines, series paths and date labels are read from the rendered `react-native-svg` elements (the dotted gray `Line`s are told apart by their `strokeDasharray`).

- **C-G01** Sessions sit at their chronological position, oldest at the left end of the plot area and newest at the right end: starts on days 0, 1, 2 and 10 give x positions in the ratio 0 : 1 : 2 : 10, read from the series path, not equally spaced; only the first and last dates are labelled; sessions that all started at the same instant sit in the middle. *Why:* R-CMP-GRAPH-1 and R-CMP-GRAPH-10.
- **C-G02** The legend names only "Average" and "Heaviest". *Why:* R-CMP-GRAPH-1.
- **C-G03** A segment is solid only between two points of the opened session's own version, otherwise dotted. *Why:* R-CMP-GRAPH-2.
- **C-G04** The axis is labelled at its start, half and top, with no guide line besides the baseline, and follows `weightAxis` (the rounding table is U-22): averages 62 and 66 with a max of 68 → labels 60, 65 and 70 kg. An all-zero exercise draws on the baseline, labelled 0, 2.5 and 5 kg. *Why:* R-CMP-GRAPH-3.
- **C-G05** Only the opened session has dots (bigger, in their line's colour); there are no dots when `currentIndex` is -1 (the opened session has no sets of that exercise). The selected session's two dots are drawn while its tooltips are open and go when they close. *Why:* R-CMP-GRAPH-4.
- **C-G06** The red point is lifted only when it would visually coincide with the blue one; otherwise it sits at its true position. *Why:* R-CMP-GRAPH-5.
- **C-G07** Only the plot area takes touches; a tap on the axis labels selects nothing. *Why:* R-CMP-GRAPH-6.
- **C-G08** A tap selects the horizontally nearest session, by x position and not by index (with uneven spacing a tap right of the midpoint between two sessions picks the later one, and on the exact midpoint also the later one), whatever the height; both tooltips open with the exact kg values, Heaviest above red and Average below blue, and they are stacked when the points are close or the boxes would overlap or cover a dot. *Why:* R-CMP-GRAPH-7.
- **C-G09** Tapping nearest to the selected session again closes the tooltips; tapping nearest to another session moves them. *Why:* R-CMP-GRAPH-8.
- **C-G10** A horizontal drag that starts anywhere in the plot area selects the session nearest to where the finger came down, with or without tooltips open and wherever the selection was, moves the selection to the nearest session as the finger moves and leaves it where the drag ends; a drag that ends on the session it selected does not close it (driven through the gesture callbacks). *Why:* R-CMP-GRAPH-9.

- **C-G11** Cuts: for weekly sessions with one 90-day pause, exactly one vertical dotted gray line is drawn, midway between the x of the two sessions on either side of the pause, from the top of the plot area down to the baseline. It is drawn before the series paths, the dots and the tooltips, so it sits under them. Both series still have a segment across the pause, solid or dotted by R-CMP-GRAPH-2 from the two ends' `own` flags. Without a long gap no such line is drawn; two long gaps give two lines. With a 2-day rhythm and a 10-day gap, no line by default and one line with `cutMinDays` 7. A graph with three sessions or fewer never has one, whatever the gaps. *Why:* R-CMP-GRAPH-11.
- **C-G12** Selected date: while a session is selected its start date, in the format of the edge labels, appears on the axis centred under the session but kept inside the plot area's width, joined by a vertical line to the higher of its two points and drawn under the tooltips. A session just after a cut shows its own real date. An edge date label that it would overlap is hidden meanwhile and comes back when the tooltips close; an edge label it does not overlap stays. *Why:* R-CMP-GRAPH-12.
- **C-G13** Dense graph: with exactly 40 sessions the graph is normal (touch target, tooltips, cuts); with 41 it has no touch target (a press on the plot area does nothing and the parent receives it), draws no tooltips even when `selected` is set, draws no selected dots and no cut line even with a 90-day pause, and still draws the axis, the legend, both edge date labels, both lines at their chronological positions, the opened session's dots and the caption `"More than 40 sessions: choose a shorter period for details"`. A normal graph has no caption. *Why:* R-CMP-GRAPH-13, and R-CMP-GRAPH-7/9 ("a graph that is not dense").

### Graphs view (C-GV) — R-SESS-3
- **C-GV01** One card per exercise in plan order. *Why:* R-SESS-3.
- **C-GV02** "Include other versions" is on at mount; off plots only the own version; "No recorded weights on this version in this period" and "No recorded weights yet" appear in their cases. *Why:* R-SESS-3.
- **C-GV03** Several graphs can have tooltips open at once; tapping a card outside its plot area closes only that graph's; tapping the list outside every card closes all. *Why:* R-CMP-GRAPH-8 (replaces the original "one tooltip across graphs").
- **C-GV04** Toggling the switch closes every graph's tooltips. *Why:* point indices differ between modes.
- **C-GV05** "Period" shows 1, 2, 3, 6 and 12 mo with "6 mo" selected whenever the view mounts (a remount goes back to 6 mo). Choosing another period gives each graph a window exactly that many calendar months wide, ending on its own exercise's latest completed session started after the opened one and at most half the period later, or on the opened session's day: a session just outside the window is not plotted and one just inside is (both ends included, by local day), and two exercises of one plan can have different windows. The switch and the minimum cut do not move a window. Choosing a period closes every graph's tooltips; pressing the selected chip does nothing. *Why:* R-SESS-3 (budget and window), R-SES-LATEST-IN-WINDOW.
- **C-GV06** "Minimum cut" shows 7, 14, 30 and 60 d with "14 d" selected whenever the view mounts. With a 2-day rhythm and one 10-day pause, the graph shows no cut line at 14 d, and one at 7 d; with a 40-day pause it has one at 14 d, 7 d and 30 d and none at 60 d (limit max(60, 8)). Choosing a chip closes every graph's tooltips and does not change the plotted sessions or the windows. *Why:* R-SESS-3 (minimum cut), R-CMP-GRAPH-11.
- **C-GV07** Cuts are computed on the sessions actually plotted: own-version sessions on days 0, 2, 4, 6 and 26 plus another version's session on day 16: with "Include other versions" on the gaps are 2, 2, 2, 10 and 10 and there is no cut line; turned off, the 20-day gap is cut (limit max(14, 8)) and a cut line appears, and back on it goes again. Messages: one plotted session → "Not enough data"; none plotted while the chain has history → "No recorded weights in this period", or "No recorded weights on this version in this period" with the switch off; no history at all → "No recorded weights yet"; a graph appears again when the period is widened. *Why:* R-CMP-GRAPH-1 and R-CMP-GRAPH-11 ("computed on the sessions actually plotted"), R-SESS-3.

### Swipe pager, calendar, picker, Resume card, small components (C-M)
- **C-M01** `SwipePager`: the `index` prop switches page; `onIndexChange` fires; both pages stay mounted. *Why:* R-CMP-PAGER, R-SESS-1.
- **C-M02** Calendar: the weekday header starts on Monday; only highlighted days are pressable, with a long-date accessibility label; today is ringed; `onDayPress` gets `YYYY-MM-DD`. *Why:* R-CMP-CALENDAR.
- **C-M03** Picker: Dec → Jan of the next year and back; the year steppers keep the month; "Today" is disabled when current. *Why:* R-CMP-CALENDAR.
- **C-M04** `ResumeCard`: "Resume" and "`<title>` · Started today at 14:32"; press and long-press are delegated; `ResumeFooter` renders nothing without a session. *Why:* R-CMP-RESUME.
- **C-M05** `SummaryCard`, `ExerciseBlock` ("3 × 8 · rest 90 s", tips only when present), `TopTabBar` selected state, `CenteredMessage`, `PrimaryButton` and `CloseButton` render and fire. *Why:* cheap guards for shared pieces.
- **C-M06** `ChoiceChips`: a radio group named by its `label`, one radio chip per option with the `format` text, exactly the chip of `value` has the checked state, pressing another chip calls `onChange` once with its option, pressing the selected chip calls nothing. *Why:* the control behind R-SESS-3's "Period" and "Minimum cut".

## 7. Screens (UI)

Rendered through the real router and services (design D9). Every entry also asserts the database where an action writes.

### Home (UI-H) — R-HOME-1..8, R-PLAN-DELETE
- **UI-H01** The app bar title is "Workout plans", and "+" opens create; no visible text other than plan titles contains "workout". *Why:* R-HOME-1.
- **UI-H02** Cards come in MRU order with "Last tracked 21 Oct" (year added for another year), "Never tracked", "≈ N min" or "No duration estimate". *Why:* R-HOME-2.
- **UI-H03** With no plans: "No plans yet." and a create button. *Why:* R-HOME-4.
- **UI-H04** A tap starts a session and opens tracking; the database has one in-progress session. *Why:* R-HOME-5.
- **UI-H05** A tap while a session is in progress shows "In progress: `<title>`" and creates nothing. Resume opens tracking, Complete sets `ended_at`, Discard asks "Discard this session?" then deletes, Cancel changes nothing. *Why:* R-HOME-7.
- **UI-H06** A long-press shows View, Edit, Delete and Cancel and does **not** start a session. *Why:* long-press must not also fire the tap.
- **UI-H07** Delete confirms, then the card disappears; the database is hard-deleted or hidden per R-PLAN-DELETE; a plan with sessions keeps them reachable from Progress. *Why:* R-HOME-6; one action, two data outcomes.
- **UI-H08** A double tap on a card creates one session and shows no in-progress dialog over tracking [KB-9, probable]. *Why:* the second tap lands while the push is in flight.
- **UI-H09** After Complete on the tracking screen, home shows the new MRU order, "Last tracked" today and the updated estimate. *Why:* refresh on focus after a data change.
- **UI-H10** A plan archived between render and tap (changed directly through the service) shows "Cannot start tracking" with the service message and doesn't navigate. *Why:* a stale list must not corrupt data.
- **UI-H11** If `getActivePlans` fails (`failReads`), the screen shows an alert and doesn't crash. *Why:* `attempt` guards every load.
- **UI-H12** The tracked plan's card stays listed, unchanged, while the Resume card shows (R-HOME-3/8); the choice dialog never appears on launch or focus (R-HOME-7). *Why:* spec.

### Create (UI-C) — R-CREATE-3, R-PLAN-VALIDATE
- **UI-C01** Each validation case (blank title, blank name, sets or reps empty, `abc`, `2.5` or `-1`) shows "Could not save plan" with the service message and persists nothing. *Why:* R-CREATE-3.
- **UI-C02** An empty rest field must show a message; today it saves 0 seconds [KB-5]. *Why:* see B-02.
- **UI-C03** A valid save returns to home, where the new card appears. *Why:* R-CREATE-3.
- **UI-C04** Rows saved after a drag keep the displayed order. *Why:* R-CREATE-2.
- **UI-C05** A double tap on "Save plan" creates exactly one plan [KB-7, probable]. *Why:* the second press lands before the screen unmounts.
- **UI-C06** Going back without saving persists nothing. *Why:* there are no drafts in the DB.
- **UI-C07** Recreating an exercise name whose plans were all deleted, with blank tips, brings back the old tips [SG-10, linked to KB-2]. *Why:* `Exercise` rows outlive plans.

### Edit (UI-E) — R-EDIT-1/2, R-PLAN-MODIFY
- **UI-E01** The form is prefilled with title, exercises, numbers and tips. *Why:* R-EDIT-1.
- **UI-E02** A title-only save keeps the id; a list change clones and hides the old version; both return back. *Why:* R-PLAN-MODIFY through the UI.
- **UI-E03** A validation error shows the message and changes nothing. *Why:* R-EDIT-1.
- **UI-E04** An archived, missing or `abc` id shows "This plan can't be edited" with no form. *Why:* R-EDIT-2.
- **UI-E05** Clearing an exercise's tips and saving stores NULL, and the view shows no tips [KB-2]. *Why:* the user's edit is silently lost today.
- **UI-E06** Editing the tracked plan mid-session (clone): home shows the clone, the Resume card still opens the session on the original, and Complete works. *Why:* SC-01 through the UI.
- **UI-E07** A tips edit on an exercise shared with another chain shows in that chain's view. *Why:* R-DB-EXERCISE through the UI.

### View (UI-V) — R-VIEW-1..5
- **UI-V01** The title; the "From: `<parent>`" link, which works for an archived parent; exercise blocks in order with tips only when present. *Why:* R-VIEW-1.
- **UI-V02** A missing or `abc` id shows "Plan not found", with the X in the app bar. *Why:* R-VIEW-2/5.
- **UI-V03** Reactivate appears only when the viewed plan is archived, never on an active plan with an archived parent. Its confirmation reads "This version becomes the active version again." without a child, and "A copy of this version becomes the active version of the plan." otherwise. *Why:* R-VIEW-3.
- **UI-V04** Confirming reactivates (checked in the database) and leaves the screen; cancelling changes nothing; double-tapping confirm reactivates once. *Why:* R-VIEW-3 and C-D10.
- **UI-V05** Data refetches on focus: reactivate from a deeper parent view, go back, and the reactivated state shows. *Why:* R-VIEW-4.
- **UI-V06** X with one view acts like Back; X after three views reached through parent links returns to the screen that opened the first (home or session); X on a deep-linked view with nothing below falls back to Back. *Why:* R-VIEW-5.

### Tracking: values (UI-T) — R-TRK-1..6, R-TRK-13
- **UI-T01** "No session in progress for this plan" shows when the session is for another plan (including a newer clone of the same chain), when there is none, and for an `abc` id. *Why:* R-TRK-1.
- **UI-T02** Resuming shows the recorded reps, weights and feedback, the current title and the current tips. *Why:* R-TRK-1, SC-11/12.
- **UI-T03** +/− writes reps immediately, with a minimum of 0. *Why:* R-TRK-3.
- **UI-T04** A slider release writes the weight. *Why:* R-TRK-4.
- **UI-T05** R-TRK-5 cascade, checked with `recordWrites`:
  - the first set-1 change without history writes set 1 and every no-history set below it, which take its range
  - sets with history are untouched
  - sets already at that value are not rewritten
  - a second set-1 change and changes to other sets write only that set
  - leaving and returning allows a cascade again

  *Why:* R-TRK-5.
- **UI-T06** A typed weight inside the range keeps the range; outside it re-centres, and cascades only when R-TRK-5 applies; `0` is accepted; invalid input writes nothing. *Why:* R-TRK-6.
- **UI-T07** Feedback is written on end-editing; Clear writes NULL; an untouched prefill is not rewritten with a different value. *Why:* R-TRK-13.
- **UI-T08** A write failure (`failOn`) shows "Could not save …" and the screen shows the database values again. *Why:* local state must not drift from the DB.

### Tracking: timers (UI-TT) — R-TRK-7..12, R-TRK-14
Fake timers, plus the AppState, Vibration and volume-key fakes.
- **UI-TT01** Timer gating follows screen order across sets and exercises, with one timer running at a time. *Why:* R-TRK-8.
- **UI-TT02** Running shows the countdown. At zero the timer rings: `Vibration.vibrate([0,800,400], true)`, volume-down is armed, and the set's displayed reps and weight are written. *Why:* R-TRK-10/11.
- **UI-TT03** Skip writes the set immediately. *Why:* R-TRK-10.
- **UI-TT04** Ringing ends, moving to "Done" and cancelling the vibration, on "Stop", `pressVolumeDown()`, AppState `background`, AppState `inactive` (iOS) or navigating away. *Why:* R-TRK-11.
- **UI-TT05** After leaving the screen, volume-down is no longer armed. *Why:* the capture must not outlive the alarm.
- **UI-TT06** A timer that expires while the screen is away finishes as "Done" without ringing, and its set is recorded. *Why:* R-TRK-11.
- **UI-TT07** A timer that expires while the *app* is in the background finishes as "Done" without ringing on return [KB-4]. *Why:* R-TRK-11.
- **UI-TT08** Timer state survives leaving and returning; it resets after a discard plus a new session that reuses the session id, with the clock advanced between them. *Why:* R-TRK-12 and rowid reuse.
- **UI-TT09** Rest 0: Rest moves to ringing on the next tick [SG-14]. *Why:* documents a zero-length timer.
- **UI-TT10** Complete with unfinished timers asks "Complete workout?" with "1 rest timer hasn't finished." or "N rest timers haven't finished."; Cancel changes nothing. *Why:* R-TRK-14.
- **UI-TT11** Confirming writes the still-focused feedback, sets `ended_at`, writes no set values (`recordWrites`), stops any ringing and leaves the screen. Completing a session resumed from the Progress tab returns to Progress (formerly SG-5, now matches R-TRK-14). *Why:* R-TRK-13/14.
- **UI-TT12** A double tap on "Complete workout" leaves the screen exactly once [KB-8, probable]. *Why:* two `router.back()` calls would pop past home.
- **UI-TT13** A running timer that expires during the exit transition after Complete does not vibrate (under Jest the screen unmounts at once; DV-07 checks a real transition). *Why:* the tick interval lives until unmount.

### Progress calendar (UI-P) — R-PROG-1..3, R-PROG-2b
- **UI-P01** It opens on the current month with today ringed; days with completed sessions are highlighted; other days are inert. *Why:* R-PROG-1/2.
- **UI-P02** A day with one session opens its detail; a day with several opens the day screen. *Why:* R-PROG-2.
- **UI-P03** Month and year stepping refetch. *Why:* R-CMP-CALENDAR.
- **UI-P04** The Resume card shows below the calendar. After Complete from its hold dialog the card goes and today is highlighted; after Discard the highlights are unchanged. *Why:* R-PROG-3; the in-progress day was never highlighted.
- **UI-P05** An in-progress session's day is not highlighted. *Why:* R-PROG-2b.
- **UI-P06** A year past 9999 shows "Could not load sessions", not a crash. *Why:* service validation surfaces as a dialog.
- **UI-P07** After the clock passes midnight, the ring and "Today" stay on the old day until the screen refocuses [SG-15]. *Why:* "today" is computed at render.
- **UI-P08** A session deleted from its detail screen is no longer highlighted on return. *Why:* R-CMP-CALENDAR "reflects sessions … deleted elsewhere".

### Day screen (UI-DY) — R-DAY-1..5
- **UI-DY01** The title is the long local date. *Why:* R-DAY-2.
- **UI-DY02** Two or more sessions show cards with the title, the local start time and "≈ N min", oldest first; an in-progress session is not listed. *Why:* R-DAY-2, R-PROG-2b.
- **UI-DY03** Tap a card, then Back from the detail: the calendar shows (the day screen popped on blur). *Why:* R-DAY-2/5.
- **UI-DY04** Switching to Workouts and back to Progress shows the calendar. *Why:* R-DAY-5.
- **UI-DY05** Resume card tap → tracking → Back shows the calendar. *Why:* R-DAY-5, a screen opened over the tabs.
- **UI-DY06** A long-press delete confirms, deletes (checked in the database, with R-PLAN-DEFERRED effects) and reloads in place. Down to one session it stays on the screen; at zero it shows "No sessions on this day". *Why:* R-DAY-3; the delete keeps the screen focused.
- **UI-DY07** A malformed date shows "Could not load sessions" and the empty message. *Why:* B-19.
- **UI-DY08** Complete from the Resume card's hold dialog lists the session in place; Discard leaves the list unchanged. *Why:* R-DAY-4.
- **UI-DY09** A deep link to a day with one session opens its detail, and Back lands on the calendar, not on an empty stack [KB-10, probable]. *Why:* the auto-forward uses `router.replace`, which the change's own design says swaps out the whole tabs route.

### Session detail (UI-SD) — R-SESS-1..6
- **UI-SD01** The title link is in the accent colour and opens the view of the session's own version, active or archived; reactivating from there works; Back returns to the session. *Why:* R-SESS-5.
- **UI-SD02** The date header shows the start date. *Why:* R-SESS-1.
- **UI-SD03** Replay and Graphs switch by tab tap and by the pager's index change; an unsaved Replay draft survives the switch. *Why:* R-SESS-1.
- **UI-SD04** Replay edit and save write only the changed values (`recordWrites`), and the view re-renders from the database. *Why:* R-SESS-4.
- **UI-SD05** After a Replay save, the Graphs tab (still mounted) shows the new weight in its tooltip. *Why:* both tabs must reflect a data change without remounting.
- **UI-SD06** Delete shows "Delete this session?" with `"<title>" and its recorded data will be removed.` and a destructive "Delete"; confirming deletes and shows the calendar, also when opened from a day screen (which is gone too); Cancel changes nothing; a failed delete (`failOn`) shows the error and stays. *Why:* R-SESS-6.
- **UI-SD07** Deleting the last session of an archived plan hard-deletes the plan (R-PLAN-DEFERRED via the UI). *Why:* data effects of a UI delete.
- **UI-SD08** A missing or `abc` id shows "Session not found". *Why:* B-17.
- **UI-SD09** Saving two changes with `failOn` on the second write leaves the first written and shows the error [SG-6]. *Why:* the Replay save is not one transaction.
- **UI-SD10** A deep link to the *in-progress* session must not show it (R-PROG-2b); today it opens with Edit and Delete [KB-11]. *Why:* `getSessionReplay` doesn't check `ended_at`.
- **UI-SD11** A route without `startedAt` shows no date and no current dots [SG-9]. *Why:* see B-20.

### Navigation and Resume card (UI-N) — R-NAV-1..3, R-HOME-8, R-CMP-RESUME
- **UI-N01** `/` redirects to `/workouts`. *Why:* R-NAV-1.
- **UI-N02** The tabs are Workouts and Progress, and nothing else. *Why:* R-NAV-2.
- **UI-N03** Stack titles read "New plan", "Edit plan", "Plan" and "Workout". *Why:* R-NAV-3.
- **UI-N04** The Resume card shows on Workouts, Progress and the day screen; it is the same element across tab switches; it is absent on pushed screens (create, edit, view, tracking, session). *Why:* R-HOME-8.
- **UI-N05** Complete or Discard from the hold dialog removes the card from every tab screen at once. *Why:* R-CMP-RESUME refresh.
- **UI-N06** The card refreshes when the tabs regain focus after tracking completes. *Why:* R-CMP-RESUME.
- **UI-N07** The card's title follows a title-only edit (after focus). *Why:* SC-12 through the UI.
- **UI-N08** Tapping the card opens the tracking screen of the session's own version, even when home lists a newer clone. *Why:* SS-13.
- **UI-N09** The card's "Started today at …" turns into "Started 30 Oct, …" after midnight once the tabs refocus [SG-15]. *Why:* the label is computed at render.

## 8. Device checklist [device]
Run by hand on Android and iOS after the suite lands; record results in `guidelines/known bugs` when they fail.

- **DV-01** TalkBack and VoiceOver slider increments record the weight. *Why:* they may fire `onValueChange` without `onSlidingComplete`.
- **DV-02** Feedback typed and then hardware Back without leaving the field is kept. *Why:* unmount may happen before `onEndEditing`.
- **DV-03** Android back on a dialog runs the cancel action. *Why:* R-NAV-4 on real hardware.
- **DV-04** The day screen's pop-on-blur shows no flash and no skipped animation. *Why:* design risk of `day-screen-replace-and-pop-on-blur`.
- **DV-05** Volume-down while ringing stops the alarm without changing the volume. *Why:* R-TRK-11; the native module is not exercised in Jest.
- **DV-06** The power button stops the vibration. *Why:* the real AppState sequence differs from the fake.
- **DV-07** KB-7, KB-8, KB-9, KB-10, KB-13 and KB-16 are confirmed or ruled out with real taps. *Why:* Jest presses are synchronous; real timing differs.

## 9. Register (feeds `guidelines/known bugs`)

### Known bugs
| Id | Title | Rules | Where | Tests |
|---|---|---|---|---|
| KB-1 | The service accepts an empty exercise list (fixed by `enforce-nonempty-plan-in-service`) | R-PLAN-VALIDATE | `workout.ts` `validatePlanInput` | SV-05, SM-11 |
| KB-2 | Clearing tips in Edit is not saved (blank tips sent as `undefined`) | R-PLAN-MODIFY, R-EDIT-1 | `plan-draft.ts` `draftToPlanInput` | UI-E05, B-06 |
| KB-3 | *Retired:* the stale Resume card after deleting the in-progress session from the day screen. That session is no longer listed there | — | — | — |
| KB-4 | A timer that expires in the background rings on return | R-TRK-11 | `use-tracking-session.ts` | UI-TT07 |
| KB-5 | An empty rest field is saved as 0 s | R-PLAN-VALIDATE, R-CREATE-3 | `plan-draft.ts` (`Number("")`) | B-02, UI-C02 |
| KB-6 | A weight ≥ ~1.8e305 is stored as `Infinity` | R-DB-WEIGHT, R-SES-RECORD | `tracking.ts` `roundWeight` | SS-07, B-10 |
| KB-7 | Double tap on Save creates two plans (probable) | R-CREATE-3 | `plan-form.tsx`, create/edit screens | UI-C05 |
| KB-8 | Double tap on Complete leaves twice (probable) | R-TRK-14 | `use-tracking-session.ts` `finish` | UI-TT12 |
| KB-9 | Double tap on a plan card shows the in-progress dialog over tracking (probable) | R-HOME-5/7 | `workouts/index.tsx` | UI-H08 |
| KB-10 | Deep link to a one-session day replaces the tabs route (probable) | R-DAY-1/5 | `day/[date].tsx` first-load `replace` | UI-DY09 |
| KB-11 | Session detail opens an in-progress session by deep link | R-PROG-2b | `getSessionReplay`, session screen | UI-SD10 |
| KB-12 | `ended_at` can precede `started_at` when the clock moves back | R-SES-COMPLETE, R-DB-TIME | `tracking.ts` `completeSession` | SS-11, ST-14 |
| KB-13 | *Retired:* a timer expiring during the exit transition after Complete did not reproduce under Jest; moved to DV-07 | — | — | — |
| KB-14 | The December 9999 month query is empty | R-SES-PROGRESS-READS | `date.ts` `localMonthRange` | ST-13 |
| KB-15 | Reactivating on a corrupt chain binds `undefined` before its "chain is corrupt" check | R-PLAN-REACTIVATE, R-LAYER-2 | `workout.ts` `reactivatePlan` | SR-06 |
| KB-16 | A second quick press on a dialog button acts on the next dialog (probable) | R-NAV-4, R-CMP-DIALOG | `dialog.tsx` `closeCurrent` | C-D10 |

### Spec gaps
| Id | Title | Tests |
|---|---|---|
| SG-1 | *Retired:* session day is now the local day (`utc-storage-local-time`) | — |
| SG-2 | Name identity is the exact trimmed text: case, internal spaces and Unicode form all count; a rename restarts history and renaming back restores it | SN-01, SN-03, SN-04, SH-15 |
| SG-3 | The same exercise twice in one plan shares one identity (tips, seeds, history) | SV-14, SN-11, SH-16 |
| SG-4 | Date and time strings follow the device locale | U-05, UI-H02 (under the fixed test locale) |
| SG-5 | *Retired:* "Complete returns to the previous screen" now matches R-TRK-14 | — |
| SG-6 | The Replay save is not atomic | UI-SD09 |
| SG-7 | No upper bound on sets, reps or rest | SV-11 |
| SG-8 | Names made of invisible characters pass validation | SV-12, B-07 |
| SG-9 | The session header date and current dots come from the `startedAt` URL parameter | B-20, UI-SD11 |
| SG-10 | `Exercise` rows are never deleted; their tips come back when the name is reused | SD-19, UI-C07 |
| SG-11 | Malformed or non-canonical route ids reach SQL (`NaN`, `" 7"`, `"0x7"`) | B-17, B-18 |
| SG-12 | *Retired:* a `-0` weight reads back as 0: REAL affinity normalizes it (DB-A08) | — |
| SG-13 | Numbers are parsed with `Number()`: `"1e1"` and `"0x10"` are accepted in the form, Replay and typed weights | B-04, B-10, B-14, U-07 |
| SG-14 | A rest-0 timer rings on the next tick | UI-TT09 |
| SG-15 | "Today" labels and the calendar ring don't update across midnight until refocus | UI-P07, UI-N09 |
