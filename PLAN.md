# PLAN.md — Friendly Competition Work Plan

This document defines how we proceed from the current state. It coordinates work across multiple coding agents and actors. `TODO.md` is kept unchanged as the original roadmap; where `TODO.md` and this plan conflict, **this plan wins**. `backlog.md` holds the full assessment and is the source of task IDs.

---

## 1. Current State (as assessed)

**Working well:**
- SPA architecture with central data hook (`useAppData`), no page reloads.
- `PredictionsView` correctly implements carry-forward display + 50% penalty.
- Scoring engine (`scoring.ts`) is correct for the cases it is given.
- Dual DB adapter pattern (SQLite local / Turso on Vercel) is in place.
- Input validation on prediction format (5 unique 3-letter codes) exists client- and server-side.

**Broken or missing (from backlog.md):**
- Leaderboard does NOT apply carry-forward scoring → standings are wrong for users who missed a race. (CLB-001)
- API routes have zero authentication; anyone can delete users/predictions. (CLB-002)
- Predictions are joined to races by `race_name` string, not `(season, round)`. (CLB-003)
- SQLite/Turso adapters have drifted apart (user reactivation, prediction upsert semantics). (CLB-004, HLB-003)
- Server accepts non-existent driver codes. (CLB-005)
- `refreshSingleRace` is an alias for full refresh. (HLB-001)
- No HTTP status checks on client fetches. (HLB-002)
- `test_fixes.js` tests patterns that no longer exist. (HLB-005)
- No automated tests at all.

**Not started / irrelevant right now:**
- Everything in `TODO.md` Phase 2 and Phase 3 (analytics, notifications, multi-league, mobile).

---

## 2. Guiding Principles

1. **Correctness before features.** Nothing in Phase 2/3 of `TODO.md` starts until M1 is done.
2. **One source of truth for scoring.** Any scoring logic change goes through a shared helper used by both the leaderboard and per-user views.
3. **Server is the validator of record.** Client validation is UX, not security.
4. **Consistency between DB adapters is a requirement, not a nicety.** Behavior must be identical locally and on Vercel.
5. **Every task is logged.** See §5 (logging conventions) — this is mandatory for multi-agent work.

---

## 3. Milestones

### M0 — Setup & Housekeeping (small, do first)
| Task | ID | Notes |
|---|---|---|
| Delete or rewrite `test_fixes.js` | HLB-005 | It tests nonexistent code. Delete; real tests come in M2. |
| Add a testing setup (Vitest recommended, lightweight) | LLB-004 | Needed before M2; no app tests yet, just the harness. |
| Move type import in `constants.ts` to top | MLB-008 | Trivial, do while touching the file for anything else. |
| Decide on `swr` / `zod`: adopt or remove | MLB-009 | Decision needed by M1 start (affects fetch helper design). |

**Exit criteria:** clean `npm run lint`, `npm run build`, test harness runnable, decisions recorded in `WORKLOG.md`.

### M1 — Critical Fixes (blocks everything else)
Order matters within M1:

1. **CLB-001 Leaderboard carry-forward** — extract a shared scoring helper (e.g., `src/lib/standings.ts` or extend `scoring.ts`) that computes a user's score for a season including carry-forward and late penalties. Use it in `calculateLeaderboard`. `PredictionsView` must switch to the same helper so the two views cannot diverge. Add unit tests for: correct position, wrong position, outside top 5, late penalty, carry-forward (first race, middle of season, back-to-back misses).
2. **CLB-003 Predictions keyed by (season, round)** — schema change in both adapters + migration of existing `race_name` rows (lookup race by name → write round_num; keep `race_name` column for display if desired, but never join on it). Update `useAppData`, `PredictionsView`, `PredictionForm`, API routes.
3. **CLB-002 Auth gate** — minimal: a server-side shared secret (env var) required by mutating endpoints (POST/DELETE on `/api/data`, `create-season`, `refresh` on `/api/races`). Client sends it from the Admin/Submit UI. Read-only GETs stay open. Document setup in README.
4. **CLB-005 Server-side driver-code validation** — validate picks against the drivers list for the season (fetch/cached list is fine).
5. **CLB-004 + HLB-003 Adapter parity** — make SQLite `addUser` reactivate soft-deleted users (match Turso), and unify prediction upsert semantics (decide: preserve `created_at` on update — recommended). While in there: remove single-statement transaction in `removeUser` (MLB-006).

**Exit criteria:** leaderboard and per-user totals match in all cases; predictions survive a Jolpica name change; mutating endpoints reject unauthenticated calls; unit tests for scoring pass; `npm run build` clean.

### M2 — High-priority Robustness
1. **HLB-002 `fetchJson` helper** — single helper that throws on non-2xx and surfaces `.error`. Replace all raw fetch-then-json calls in `useAppData`.
2. **HLB-001 Real `refreshSingleRace(round)`** — call `/api/races?action=results&round=N`, update only that race in state. Wire it in `RaceInfo`.
3. **HLB-004 Case-insensitive username uniqueness** — `COLLATE NOCASE` (or normalized column) in both adapters + server-side normalization (MLB-007).
4. **MLB-004 Single DB abstraction** — export one `db` object selected by `isVercel` instead of per-function dynamic imports. This is a refactor; do it after HLB-004 so parity fixes land first.
5. **MLB-005 Turso cache** — move `api_cache` to the Turso table or drop the layer. Decide and record.

**Exit criteria:** all error paths surface real errors to the user; single-race refresh works; adapters share one dispatch mechanism.

### M3 — Medium Items & Cleanup (parallelizable)
Can be picked up in any order, one task per agent:
- MLB-001 rename `RaceResult.id` → `driverCode` (mechanical, good first task for a new agent).
- MLB-002 season default via env/config.
- MLB-003 prediction deadline/lockout (needs a decision on qualifying-time availability from Jolpica — research first).
- MLB-009 finalize `swr`/`zod` adoption (if adopted: zod schemas on API routes).
- LLB-001, LLB-002 small UX/state fixes.
- LLB-003 document runtime/edge config needs in README.

### M4 — Resume `TODO.md` Phase 1 leftovers, then Phase 2
Only after M1–M3:
- Wire the existing `ToastContext`/`Toast` into `layout.tsx` and replace inline status messages (note: components already exist, just unwired).
- Verify/remove stale Phase 1 items already done (form reset is implemented).
- Then, and only then, `TODO.md` Phase 2 (tie-breaking, analytics) using the now-correct scoring foundation.

Phase 3 stays parked.

---

## 4. Multi-Agent Coordination Rules

1. **The queue is the GitHub issue tracker.** `TODO.md` and `backlog.md` are reference documents only. Every actionable item is a GitHub issue with a milestone (M1–M4) or an `icebox` label; `backlog.md` holds the backlog→issue mapping.
2. **Claim before you code.** Assign yourself to the issue on GitHub and comment "starting". Add a row to `WORKLOG.md` with status `in-progress` and the issue number.
3. **One task per agent at a time.** No parallel edits to the same file cluster:
   - Scoring cluster: `scoring.ts`, `standings.ts`, `useAppData.ts` → serialize.
   - DB cluster: `db-sqlite.ts`, `db-turso.ts` → serialize.
   - API cluster: `api/data/route.ts`, `api/races/route.ts` → serialize.
   - Components can be worked in parallel if they don't touch the above.
4. **Small, verifiable units.** One issue per agent at a time; large issues (e.g. #5/CLB-001) may be split into clearly-marked parts. M1 items are each separate sessions.
5. **Verification gate.** A task is not done until, in this repo:
   - `npm run lint` clean,
   - `npm run build` clean,
   - scoring-related tasks: new/updated unit tests pass,
   - DB-adapter tasks: manually verified against both adapters (local SQLite + note what was verified for Turso).
6. **PR links the issue.** Use `Closes #N` / `Fixes #N` in the PR description so the issue auto-closes on merge; issue numbers map back to backlog IDs via `backlog.md`.
7. **Never edit `TODO.md` or `backlog.md` to mark work done.** Status lives in GitHub issues and `WORKLOG.md`. Those two documents are reference material; `WORKLOG.md` is the ledger.
8. **Schema changes require a migration note.** Any change to table shapes must include a one-off migration snippet recorded in `WORKLOG.md` (and applied to any live DB).

---

## 5. Logging Conventions (mandatory)

All completed or in-progress work is recorded in `WORKLOG.md` at the repo root. Issue tracking lives on GitHub; the ledger records execution detail (what changed, verification results, handoffs). Entry format, newest first:

```
## [YYYY-MM-DD] — <agent/actor name> — <issue #N / backlog ID or "misc">
- Status: in-progress | done | blocked | abandoned
- Changed: <files touched>
- Summary: <1–3 lines, what was done and why>
- Verification: <lint/build/tests run and result, or "not run" with reason>
- Notes / handoff: <anything the next agent needs to know>
```

Rules:
- Update your entry's status when the task finishes; do not append a second entry for the same task unless new work was done.
- Blocked tasks must state what unblocks them.
- Decision records (e.g., "swr removed", "upsert preserves created_at") go in the entry's Notes and are binding until changed in a later entry.

---

## 6. Immediate Next Steps

1. ~~Create `WORKLOG.md`~~ — done.
2. ~~Execute M0~~ — done (commit `638df73`, issues #1–#4 closed; npm verification pending on a machine with Node).
3. Start M1 item 1 (CLB-001 = GitHub issue #5, leaderboard carry-forward) — it is the single highest-value fix and unlocks honest analytics later.
4. Push `chore/m0-housekeeping` and open a PR referencing issues #1–#4.
