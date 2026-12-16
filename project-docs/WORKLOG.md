# WORKLOG.md — Work Ledger

Ledger of all work done by agents and actors on this repo. Newest entries first. Format is defined in `PLAN.md` §5. Status lives here only — do not edit `TODO.md` or `backlog.md` to track progress.

Entry format:

```
## [YYYY-MM-DD] — <agent/actor name> — <task ID or "misc">
- Status: in-progress | done | blocked | abandoned
- Changed: <files touched>
- Summary: <1–3 lines, what was done and why>
- Verification: <lint/build/tests run and result, or "not run" with reason>
- Notes / handoff: <anything the next agent needs to know>
```

---

<!-- Entries below, newest first -->

## [2026-12-16] — pi (coding agent) — CLB-002 / issue #6 — Auth gate on mutating API routes
- Status: done (build/tests/lint clean; ready for deploy after setting ADMIN_SECRET)
- Changed:
  - `src/lib/auth.ts` (new) — shared `isAdminAuthValid` / `adminAuthError` helpers using `ADMIN_SECRET` env var and `x-admin-secret` header.
  - `src/components/AdminSecretProvider.tsx` (new) — React context/provider for the admin secret + `AdminSecretInput` component.
  - `src/app/layout.tsx` — wraps app with `AdminSecretProvider`.
  - `src/app/page.tsx` — renders `AdminSecretInput` in the header next to the season switcher.
  - `src/hooks/useAppData.ts` — mutating fetches (add/remove user, save/remove prediction, refresh data, create season, refresh drivers) now include the `x-admin-secret` header.
  - `src/app/api/data/route.ts` — POST and DELETE handlers require admin auth.
  - `src/app/api/races/route.ts` — `refresh`, `create-season`, and `refresh-drivers` actions require admin auth.
  - `.env.local.example` and `README.md` — documented `ADMIN_SECRET` setup.
- Summary: Adds a minimal shared-secret auth gate to all mutating endpoints. Read-only GET endpoints remain public. The secret is entered once in the UI header and sent with every mutating request.
- Verification: `npm run lint` clean, `npm run test` 23/23 passed, `npm run build` passed.
- Notes / handoff:
  - `ADMIN_SECRET` must be set in production (Vercel env vars) before deploying this branch.
  - This is intentionally simple: one shared league/admin passcode, not per-user auth.

## [2026-12-16] — pi (coding agent) — CLB-003 / issue #7 — Predictions keyed by (season, round)
- Status: done (build/tests/lint clean; functional check passed — prediction submission, Predictions tab, and leaderboard all behave correctly)
- Changed:
  - `src/lib/types.ts` — added `round: number` to `Prediction` interface.
  - `src/lib/db-sqlite.ts` — added `round_num` column to predictions, backfill migration from `races` table, updated unique key to `(user_id, season, round_num)`, and updated `savePrediction`/`removePrediction` signatures to use round.
  - `src/lib/db-turso.ts` — same schema migration + round-based queries and signatures for the Turso/libSQL adapter.
  - `src/app/api/data/route.ts` — prediction POST/DELETE now accept and validate `round` instead of relying on `raceName` as the key.
  - `src/hooks/useAppData.ts` — `savePrediction` and `removePrediction` callbacks now pass round.
  - `src/components/PredictionForm.tsx` — race selector uses `round` as value; save/remove pass round + raceName.
  - `src/components/PredictionsView.tsx` — updated `onRemovePrediction` type signature to round.
  - `src/lib/standings.ts` — scoring/carry-forward now matches predictions by `round` instead of `raceName`.
  - `src/lib/__tests__/standings.test.ts` — updated fixtures to include `round`.
- Summary: Completes the CLB-003 migration so predictions are keyed by `(season, round)` rather than the race-name string. The SQLite work was already started in the working tree; this change propagates it through the Turso adapter, API layer, hooks, components, and scoring logic so the branch builds and tests pass.
- Verification: `npm run lint` clean, `npm run test` 23/23 passed, `npm run build` passed.
- Notes / handoff:
  - `race_name` column is retained for display/audit but is no longer part of the unique key or join.
  - Existing local SQLite and deployed Turso databases will be migrated automatically on first request (column added, rows backfilled from `races`, unique index created).
  - Functional check recommended: submit a prediction via the form and confirm it appears in the Predictions tab and leaderboard.

## [2026-12-16] — pi (coding agent) — misc — Reorganize project-management docs
- Status: done
- Changed:
  - Created `project-docs/` directory.
  - Moved `PLAN.md`, `TODO.md`, `WORKLOG.md`, `INCEPTION.md`, `ARCHITECTURE.md`, `backlog.md`, and `ui-ux-plan.md` from repo root into `project-docs/`.
  - Updated `project-docs/TODO.md` reference to `README.md` to use `../README.md`.
  - Updated `project-docs/PLAN.md` logging convention note to point to `project-docs/WORKLOG.md`.
  - Updated `README.md` deployment, environment-variable, and project-structure details to match the current Turso/libSQL setup.
  - Added a `Documentation` section in `README.md` linking to `project-docs/`.
  - Added this WORKLOG entry.
- Summary: Consolidated project-management and planning Markdown files into a single intuitive folder, keeping `README.md`, `AGENTS.md`, and `CLAUDE.md` at the repo root.
- Verification: `npm run lint` clean, `npm test` 23/23 passed.
- Notes / handoff: Internal references among the moved files remain valid because they share the same directory. No code files were changed.

## [2026-12-05] — pi (coding agent) — issue #5 / CLB-001 — Leaderboard carry-forward scoring
- Status: done (pending npm verification on a machine with Node)
- Changed:
  - `src/lib/standings.ts` (new) — shared scoring module: `scoreUserRace(userId, race, races, predictions)` implements the carry-forward rule once, and `calculateLeaderboard(races, users, predictions, season)` builds standings from it
  - `src/hooks/useAppData.ts` — removed the local `calculateLeaderboard` (which ignored carry-forward); now imports from `@/lib/standings`; dropped unused `calculatePoints` import
  - `src/components/PredictionsView.tsx` — replaced the inline carry-forward logic with `scoreUserRace` so the per-user view and the leaderboard cannot diverge; removed unused `ScoredPrediction`/scoring imports
  - `src/lib/__tests__/scoring.test.ts` (new) — 15 unit tests for `calculatePoints` / `calculateDriverBreakdown` (full/half/zero points, late & missing penalties, boundary cases)
  - `src/lib/__tests__/standings.test.ts` (new) — 9 tests for `scoreUserRace` (carry-forward, skipping races without predictions, first-race miss, no-results) and `calculateLeaderboard` (carry-forward parity with per-user view, late penalties, zero users, scheduled races)
- Summary: Fixes the core inconsistency where the leaderboard summed only explicit predictions while `PredictionsView` applied the carry-forward + 50% penalty rule. There is now a single scoring path: `standings.ts` → used by both `calculateLeaderboard` (hook) and `PredictionsView` (per-user cards). Scoring semantics are unchanged for users who submitted predictions; users who missed races now correctly receive carry-forward points on the leaderboard.
- Verification: **Not run — no Node/npm in this environment.** Required before merge: `npm install`, `npm run lint`, `npm run build`, `npm run test` (24 tests expected to pass). Reviewer should confirm leaderboard total for a user who missed a race now equals the total shown in Predictions tab.
- Notes / handoff:
  - Behavior change (intentional): leaderboard `racePoints[round]` for a missed race is now non-zero (carry-forward points), matching the per-user view. Anything consuming `racePoints` for "did not compete" detection would need rethinking — no current consumers do.
  - Carry-forward walks backwards by round order and uses the most recent prior race with *any* prediction, even one from a race without results — same semantics as the previous `PredictionsView` logic.
  - Matching is still by `raceName` (CLB-003, issue #7) — unchanged scope; do not conflate.
  - Branch: `fix/clb-001-leaderboard-carry-forward`, stacked on `chore/m0-housekeeping` (PR #37). PR references issue #5.

## [2026-12-05] — pi (coding agent) — GitHub issue migration (per discussion with owner)
- Status: done
- Changed: `backlog.md` (migration banner + issue mapping + audit of non-converted TODO.md items), `PLAN.md` §4–§6 (queue is now GitHub Issues; claim rule updated; next steps updated)
- Summary: Migrated all actionable work to GitHub Issues on `zingarelho/friendly-competition`:
  - 23 backlog items → issues #1–#23 with criticality labels (`critical`/`high`/`medium`/`low`) and milestones M1–M3.
  - M0 items (#1–#4) closed immediately — done in commit `638df73`.
  - 7 TODO.md Phase 1 leftovers → issues #24–#30, milestone **M4 — TODO.md Phase 1 leftovers**.
  - 6 TODO.md Phase 2 items → issues #31–#36, label `icebox`, no milestone.
  - TODO.md Phase 3 **not** migrated (stays in TODO.md as wishlist archive).
  - Created milestones: M1 (#1), M2 (#2), M3 (#3), M4 (#4) and labels: critical, high, medium, low, icebox.
- Verification: `gh api repos/.../milestones` and `gh issue list` confirmed creation; all issue numbers captured in mapping table in `backlog.md`.
- Notes / handoff:
  - TODO.md items **not** converted (audit recorded in `backlog.md` banner): form reset (done), leaderboard useMemo (done/ineffective), season selector (done), duplicate-prediction validation (folded into #5 tests), Vercel Postgres JWT handling (speculative, DB layer now Turso).
  - Backlog IDs CLB/HLB/MLB/LLB remain the canonical internal references; GitHub issue numbers are the tracking keys. Mapping lives in `backlog.md`.
  - Next: push `chore/m0-housekeeping`, open PR referencing #1–#4, then start #5 (CLB-001).

## [2026-12-05] — pi (coding agent) — M0 (HLB-005, LLB-004, MLB-008, MLB-009) + planning docs
- Status: done (pending npm install / verification on a machine with Node)
- Changed:
  - `PLAN.md` (new) — work plan with milestones M0–M4, coordination rules, logging conventions
  - `backlog.md` (new) — full code assessment, task IDs CLB/HLB/MLB/LLB
  - `WORKLOG.md` (new) — this ledger
  - `test_fixes.js` (deleted) — HLB-005
  - `package.json` — added `vitest ^3.2.4` (dev), `test`/`test:watch` scripts; **removed `swr`** (decision, see Notes)
  - `src/lib/constants.ts` — moved `import type { Driver }` to top of file (MLB-008)
- Summary: Executed milestone M0 from `PLAN.md`: deleted the stale `test_fixes.js` which asserted against code patterns that no longer exist (HLB-005); added the Vitest test harness so M1 scoring tests have a runner (LLB-004); resolved the `swr`/`zod` decision (MLB-009); trivial import ordering cleanup (MLB-008).
- Verification: **Not run — no Node/npm available in the agent's environment.** Required follow-up before merge: `npm install` (regenerates `package-lock.json`, dropping `swr`, adding `vitest`), then `npm run lint`, `npm run build`, `npm run test` (expected: 0 tests, exit 0 or "no tests found" per vitest config; add a placeholder if it errors).
- Notes / handoff (decision records):
  1. **`swr` removed, `zod` kept.** Data fetching will use a custom `fetchJson` helper (M2, HLB-002); zod will be adopted in M3 for API route validation schemas (MLB-009). Revisit only if a future feature genuinely needs SWR's caching/revalidation.
  2. `package-lock.json` is now out of sync with `package.json` until `npm install` runs — first agent with Node must run it and commit the updated lockfile on this branch.
  3. Next task per `PLAN.md` §6: M1 item 1 (CLB-001, leaderboard carry-forward) — serialize on the scoring cluster (`scoring.ts`, `useAppData.ts`).
