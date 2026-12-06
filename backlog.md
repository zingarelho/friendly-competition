# Friendly Competition — Code Backlog

> **STATUS: MIGRATED TO GITHUB ISSUES (2026-12-05).**
> This document is now historical reference — the authoritative queue is the
> GitHub issue tracker. Mapping:
>
> | Backlog ID | Issue | | Backlog ID | Issue |
> |---|---|---|---|---|
> | CLB-001 | #5 | | MLB-004 | #15 |
> | CLB-002 | #6 | | MLB-005 | #16 |
> | CLB-003 | #7 | | MLB-001 | #17 |
> | CLB-004 | #8 | | MLB-002 | #18 |
> | CLB-005 | #9 | | MLB-003 | #19 |
> | HLB-001 | #12 | | MLB-007 | #20 |
> | HLB-002 | #13 | | MLB-006 | #11 |
> | HLB-003 | #10 | | LLB-001 | #21 |
> | HLB-004 | #14 | | LLB-002 | #22 |
> | MLB-008 | #2 | | LLB-003 | #23 |
> | MLB-009 | #3 | | LLB-004 | #4 |
> | HLB-005 | #1 | | | |
>
> M0 items (#1–#4) were closed immediately: done in commit `638df73`.
> TODO.md Phase 1 leftovers → issues #24–#30 (milestone M4).
> TODO.md Phase 2 → issues #31–#36 (label `icebox`). TODO.md Phase 3 was
> **not** migrated — it stays in `TODO.md` as a wishlist archive.
>
> **Migration audit — TODO.md items deliberately not converted to issues**
> (already done, recorded here instead):
> - "Add form reset after successful prediction submission" — implemented in
>   `PredictionForm.tsx::handleSubmit`.
> - "Optimize leaderboard calculation with `useMemo`" — effectively done; the
>   leaderboard is computed once per data load, `useMemo` adds nothing.
> - "Add season selector" — implemented (`SeasonSwitcher.tsx`).
> - "Validate duplicate prediction prevention" — covered by M1 scoring tests
>   (#5) rather than a standalone issue.
> - "Handle JWT expiration for Vercel Postgres (if applicable)" — skipped as
>   speculative; the DB layer now targets Turso/libSQL.

Backlog generated from the codebase assessment. Items are ranked by criticality (not by effort). Focus is on core logic, correctness, data integrity, and maintainability. Cosmetic items are intentionally excluded.

---

## 1. Critical

### CLB-001: Leaderboard ignores carry-forward scoring rule
- **Status:** Open
- **Component:** Scoring / Leaderboard
- **Files:** `src/hooks/useAppData.ts::calculateLeaderboard`
- **Problem:** `calculateLeaderboard` only sums explicit predictions. It never applies the "carry forward last valid picks with 50% penalty" rule, while `PredictionsView` does.
- **Impact:** Leaderboard totals differ from per-user prediction totals. The leaderboard—the core feature—gives wrong standings when any user misses a race.
- **Acceptance Criteria:**
  - [ ] Leaderboard includes carry-forward points for any race a user did not predict but for which results exist.
  - [ ] A single scoring helper is used by both the leaderboard and `PredictionsView` so the two cannot diverge.
  - [ ] Add unit tests covering carry-forward, late penalty, and mixed scenarios.

### CLB-002: No authentication or authorization on API routes
- **Status:** Open
- **Component:** API / Security
- **Files:** `src/app/api/data/route.ts`, `src/app/api/races/route.ts`
- **Problem:** Any client can add/delete users, add/delete predictions, create seasons, and refresh external data.
- **Impact:** Data can be destroyed or tampered with by unauthenticated clients.
- **Acceptance Criteria:**
  - [ ] Destructive operations (DELETE user/prediction, create season, refresh data) require authentication/authorization.
  - [ ] For a private league, a simple admin secret/passcode header is acceptable as a first step.
  - [ ] Read-only endpoints can remain public if desired.

### CLB-003: Predictions matched by race name string instead of round key
- **Status:** Open
- **Component:** Data model / DB
- **Files:** `src/hooks/useAppData.ts::calculateLeaderboard`, `src/components/PredictionsView.tsx`, `src/components/PredictionForm.tsx`, `src/lib/db-sqlite.ts::predictions.race_name`, `src/lib/db-turso.ts::predictions.race_name`
- **Problem:** Predictions are stored and joined by `race_name` text. If Jolpica returns a slightly different name, all predictions become orphaned.
- **Impact:** Silent data loss and broken scoring.
- **Acceptance Criteria:**
  - [ ] Predictions table stores `(season, round_num)` and references races via that composite key.
  - [ ] UI joins on `(season, round_num)`, not `raceName`.
  - [ ] Migration/one-off script updates existing predictions to use the new key.

### CLB-004: SQLite `addUser` cannot reactivate soft-deleted users
- **Status:** Open
- **Component:** DB adapter
- **File:** `src/lib/db-sqlite.ts::addUser`
- **Problem:** Uses `INSERT OR IGNORE`, which does nothing when a removed user exists, then returns the deactivated row. `getUsers` filters `is_active = 1`, so the user is not listed and re-adding appears to succeed silently.
- **Impact:** Inconsistent behavior with Turso (`ON CONFLICT ... SET is_active = 1`) and confusing UX.
- **Acceptance Criteria:**
  - [ ] SQLite reactivates an existing soft-deleted user on re-add.
  - [ ] Behavior matches Turso exactly, or both use a shared normalization helper.

### CLB-005: Server accepts non-existent driver codes
- **Status:** Open
- **Component:** API / Validation
- **File:** `src/app/api/data/route.ts::POST (prediction)`
- **Problem:** The API validates the format (3 uppercase letters) but not whether the code exists for the season.
- **Impact:** Invalid predictions like `ZZZ` can be stored and scored as zero.
- **Acceptance Criteria:**
  - [ ] Server validates each pick against the known driver list for the target season.
  - [ ] Clear error returned for unknown driver codes.

---

## 2. High

### HLB-001: `refreshSingleRace` is actually a full refresh
- **Status:** Open
- **Component:** Data fetching
- **Files:** `src/hooks/useAppData.ts` (return object), `src/components/RaceInfo.tsx`
- **Problem:** `refreshSingleRace: refreshFromAPI` means the single-race action refreshes the entire season.
- **Impact:** Misleading UX and unnecessary external API load.
- **Acceptance Criteria:**
  - [ ] Implement `refreshSingleRace(round)` that calls `/api/races?action=results&round=N`.
  - [ ] Refetch and update only that race in local state.

### HLB-002: API responses parsed without checking HTTP status
- **Status:** Open
- **Component:** Data fetching
- **Files:** `src/hooks/useAppData.ts::loadSeasonData`, `refreshFromAPI`, `addUser`, `removeUser`, `savePrediction`, etc.
- **Problem:** `fetch(...).then(r => r.json())` is used everywhere without checking `r.ok`.
- **Impact:** Error responses (which still return JSON like `{ error: ... }`) are treated as data, causing confusing downstream failures.
- **Acceptance Criteria:**
  - [ ] Introduce a `fetchJson` helper that throws on non-2xx and extracts `.error` when present.
  - [ ] Replace all raw `fetch(...).then(r => r.json())` calls in `useAppData` with the helper.

### HLB-003: Prediction upsert semantics differ between SQLite and Turso
- **Status:** Open
- **Component:** DB adapter
- **Files:** `src/lib/db-sqlite.ts::savePrediction`, `src/lib/db-turso.ts::savePrediction`
- **Problem:** SQLite uses `INSERT OR REPLACE` (loses `id`, resets `created_at`), while Turso uses `ON CONFLICT DO UPDATE` (preserves them).
- **Impact:** Different behavior between local dev and production.
- **Acceptance Criteria:**
  - [ ] Both adapters use identical upsert semantics.
  - [ ] Decide whether updating a prediction should preserve or reset `created_at`, and apply consistently.

### HLB-004: Case-insensitive duplicate check on client, case-sensitive uniqueness on server
- **Status:** Open
- **Component:** User management
- **Files:** `src/components/UserManagement.tsx::handleAdd`, `src/lib/db-sqlite.ts`, `src/lib/db-turso.ts`
- **Problem:** Client rejects `"alice"` if `"Alice"` exists, but the DB treats them as different users.
- **Impact:** Can create confusing duplicate accounts that bypass the UI guard.
- **Acceptance Criteria:**
  - [ ] Server uniqueness check is case-insensitive (`COLLATE NOCASE` in SQLite/Turso or normalized input).
  - [ ] Client and server validation stay aligned.

### HLB-005: Outdated/stale test script
- **Status:** Open
- **Component:** QA
- **File:** `test_fixes.js`
- **Problem:** Checks for code patterns like `userMap.get(userData.id)!.racePoints[race.round] = 0;` and `refreshAllData: refreshAllData` that do not exist.
- **Impact:** Test script gives false positives/negatives and cannot catch real regressions.
- **Acceptance Criteria:**
  - [ ] Delete `test_fixes.js` or rewrite it against current behavior.
  - [ ] Prefer real unit tests (e.g., for scoring and DB round-trips) over string checks.

---

## 3. Medium

### MLB-001: `RaceResult.id` semantically means driver code
- **Status:** Open
- **Component:** Types / Scoring
- **Files:** `src/lib/types.ts`, `src/lib/scoring.ts`
- **Problem:** `RaceResult.id` actually stores the 3-letter driver code. Ambiguous naming.
- **Impact:** Future maintainers can misinterpret the model.
- **Acceptance Criteria:**
  - [ ] Rename `id` to `driverCode` across `RaceResult`, scoring functions, DB adapters, and components.
  - [ ] Update tests accordingly.

### MLB-002: `CURRENT_SEASON` relies on module-load date
- **Status:** Open
- **Component:** Config
- **File:** `src/lib/constants.ts`
- **Problem:** `new Date().getFullYear()` is evaluated whenever the module loads. Year rollover behavior is implicit.
- **Impact:** Hard to reason about season defaults, especially at build time or long-lived processes.
- **Acceptance Criteria:**
  - [ ] Make default season configurable via env or explicit app config.
  - [ ] Keep runtime fallback if desired, but document the behavior.

### MLB-003: No automatic deadline/lockout for predictions
- **Status:** Open
- **Component:** Predictions
- **Files:** `src/components/PredictionForm.tsx`, `src/app/api/data/route.ts`
- **Problem:** Predictions can be submitted for races that already ran, and `isLate` relies on the user checking a box.
- **Impact:** Easy to game or forget; inconsistent fairness.
- **Acceptance Criteria:**
  - [ ] Server computes lateness from qualifying date/time if available, or from race date.
  - [ ] Optionally reject late submissions or require admin override.

### MLB-004: DB adapter dispatch duplicated in every function
- **Status:** Open
- **Component:** DB abstraction
- **File:** `src/lib/db-sqlite.ts`
- **Problem:** Every exported function repeats the `if (isVercel) { await import("./db-turso"); ... }` block.
- **Impact:** Repetitive, easy to drift, and every DB call pays a conditional dynamic import.
- **Acceptance Criteria:**
  - [ ] Export a single `db` object selected once at startup based on `isVercel`.
  - [ ] All API routes use the same `db` abstraction.

### MLB-005: Turso API cache is per-invocation memory
- **Status:** Open
- **Component:** Caching
- **File:** `src/lib/db-turso.ts::getCachedData`, `setCachedData`
- **Problem:** Uses a module-level `Map`. On serverless, the map is recreated per function instance, so caching is effectively useless.
- **Impact:** Added complexity with no production benefit.
- **Acceptance Criteria:**
  - [ ] Use the Turso DB `api_cache` table, or remove the cache layer entirely.

### MLB-006: `removeUser` SQLite transaction wraps a single statement
- **Status:** Open
- **Component:** DB adapter
- **File:** `src/lib/db-sqlite.ts::removeUser`
- **Problem:** `db.transaction(() => { single UPDATE })()` is unnecessary.
- **Impact:** Noise.
- **Acceptance Criteria:**
  - [ ] Remove the transaction wrapper or justify it with a comment.

### MLB-007: Usernames not normalized on server
- **Status:** Open
- **Component:** User management
- **Files:** `src/app/api/data/route.ts::POST (user)`, `src/lib/db-sqlite.ts`, `src/lib/db-turso.ts`
- **Problem:** Only `.trim()` is applied; casing/whitespace handling differs from client.
- **Impact:** Can create near-duplicate users.
- **Acceptance Criteria:**
  - [ ] Normalize username (trim + consistent case) server-side before insert.
  - [ ] Update client-side validation to match.

### MLB-008: Type-only import placed at bottom of `constants.ts`
- **Status:** Open
- **Component:** Code style / Maintainability
- **File:** `src/lib/constants.ts`
- **Problem:** `import type { Driver } from "./types";` appears after it is used.
- **Impact:** Confusing, though valid TypeScript.
- **Acceptance Criteria:**
  - [ ] Move imports to the top of the file.

### MLB-009: Unused dependencies (`swr`, `zod`)
- **Status:** Open
- **Component:** Dependencies
- **File:** `package.json`
- **Problem:** Installed but not used; manual validation and raw fetch are used instead.
- **Impact:** Bloat and missed opportunities for cleaner code.
- **Acceptance Criteria:**
  - [ ] Either adopt `swr` for data fetching and `zod` for API validation, or remove them from `package.json`.

---

## 4. Low / Observations

### LLB-001: `RaceCard` shows full results when a user has no prediction
- **Status:** Open
- **Component:** UI / UX logic
- **File:** `src/components/RaceCard.tsx`
- **Problem:** When results exist but the selected user did not predict, the card renders the race results table plus a "No prediction" message.
- **Impact:** Ambiguous intent; may clutter the predictions view.
- **Acceptance Criteria:**
  - [ ] Decide whether to show results for skipped races in the predictions tab.
  - [ ] Make the display consistent with that decision.

### LLB-002: `availableSeasons` defaults to `[2026]` before API returns
- **Status:** Open
- **Component:** State management
- **File:** `src/hooks/useAppData.ts`
- **Problem:** Initial state hard-codes 2026, then gets overwritten by the API call.
- **Impact:** Potential flash of wrong season or stale state during first render.
- **Acceptance Criteria:**
  - [ ] Start with an empty list or derive from `activeSeason` until fetched.

### LLB-003: Empty `next.config.ts`
- **Status:** Open
- **Component:** Config
- **File:** `next.config.ts`
- **Problem:** No runtime/edge configuration yet.
- **Impact:** Not a problem today, but Turso/edge settings may be needed later.
- **Acceptance Criteria:**
  - [ ] Document whether any edge/runtime config is needed for Turso.

### LLB-004: No unit tests for scoring engine
- **Status:** Open
- **Component:** QA
- **File:** `src/lib/scoring.ts`
- **Problem:** The scoring engine is the most algorithm-sensitive module and has no automated tests.
- **Impact:** Regressions in scoring rules can go unnoticed.
- **Acceptance Criteria:**
  - [ ] Add tests for correct position, wrong position in top 5, driver outside top 5, late penalty, and missing/carry-forward penalty.

---

## Cross-Cutting Themes

1. **Consistency between SQLite and Turso adapters.** Several items stem from duplicated logic that drifted apart. A single DB abstraction layer would prevent many of these.
2. **Validation belongs on the server.** Client-side checks are helpful for UX, but cannot enforce correctness.
3. **Tests are missing for the most important logic.** Scoring and data round-trips need automated coverage.

---

## Quick Reference: Files to Touch Most

- `src/hooks/useAppData.ts`
- `src/lib/scoring.ts`
- `src/lib/db-sqlite.ts`
- `src/lib/db-turso.ts`
- `src/app/api/data/route.ts`
- `src/app/api/races/route.ts`
- `src/components/PredictionsView.tsx`
- `src/components/PredictionForm.tsx`
- `src/lib/types.ts`
