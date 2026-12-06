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
