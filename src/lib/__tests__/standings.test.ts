import { describe, it, expect } from "vitest";
import { scoreUserRace, calculateLeaderboard } from "../standings";
import type { Prediction, RaceResult, RaceWithResults, User } from "../types";

function race(round: number, name: string, results: RaceResult[] = []): RaceWithResults {
  return { round, name, date: "2026-01-01", season: 2026, results, status: results.length > 0 ? "finished" : "scheduled" };
}

function prediction(userId: number, round: number, raceName: string, picks: string[], isLate = false): Prediction {
  return { userId, username: `user${userId}`, round, raceName, season: 2026, picks, isLate };
}

const R1 = race(1, "Race 1", [
  { id: "VER", points: 25 },
  { id: "NOR", points: 18 },
  { id: "LEC", points: 15 },
  { id: "HAM", points: 12 },
  { id: "PIA", points: 10 },
]);
const R2 = race(2, "Race 2", [
  { id: "NOR", points: 25 },
  { id: "VER", points: 18 },
  { id: "LEC", points: 15 },
  { id: "HAM", points: 12 },
  { id: "PIA", points: 10 },
]);
const R3 = race(3, "Race 3"); // scheduled, no results

const USERS: User[] = [
  { id: 1, username: "alice", isActive: true },
  { id: 2, username: "bob", isActive: true },
];

describe("scoreUserRace", () => {
  it("scores an existing prediction with its own lateness flag", () => {
    const preds = [prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"], true)];
    const { prediction: pred, scored, isCarryForward } = scoreUserRace(1, R1, [R1], preds);
    expect(pred?.isLate).toBe(true);
    expect(isCarryForward).toBe(false);
    expect(scored?.finalTotal).toBe(40); // 80 * 0.5
  });

  it("carries forward the most recent prior prediction with the missing penalty", () => {
    const preds = [prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"])];
    const { scored, isCarryForward, carriedFrom } = scoreUserRace(1, R2, [R1, R2], preds);
    expect(isCarryForward).toBe(true);
    expect(carriedFrom).toBe("Race 1");
    // Race 2 result order differs: VER predicted P1, actual P2 → half of 18 = 9;
    // NOR predicted P2, actual P1 → half of 25 = 12.5; LEC/HAM/PIA exact →
    // subtotal 58.5 → ×0.5 = 29.25
    expect(scored?.finalTotal).toBe(29.25);
  });

  it("skips over races without predictions when carrying forward", () => {
    const preds = [
      prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"]),
      // no prediction for Race 2
    ];
    const r3 = race(3, "Race 3", R2.results);
    const { isCarryForward, carriedFrom, scored } = scoreUserRace(1, r3, [R1, R2, r3], preds);
    expect(isCarryForward).toBe(true);
    expect(carriedFrom).toBe("Race 1"); // not Race 2 (no prediction there)
    expect(scored?.isMissing).toBe(true);
  });

  it("returns nothing scored for the first race when the user has no prediction", () => {
    const { scored, isCarryForward } = scoreUserRace(2, R1, [R1], []);
    expect(scored).toBeUndefined();
    expect(isCarryForward).toBe(false);
  });

  it("returns nothing scored when the race has no results yet", () => {
    const preds = [prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"])];
    const { scored } = scoreUserRace(1, R3, [R1, R2, R3], preds);
    expect(scored).toBeUndefined();
  });
});

describe("calculateLeaderboard", () => {
  it("matches per-user totals including carry-forward", () => {
    const preds = [
      prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"]), // 80
      // alice misses Race 2 → carry forward Race 1 picks: 74.5 * 0.5 = 37.25
      prediction(2, 2, "Race 2", ["NOR", "VER", "LEC", "HAM", "PIA"]), // 80
    ];
    const board = calculateLeaderboard([R1, R2, R3], USERS, preds, 2026);

    const alice = board.find((e) => e.userId === 1)!;
    const bob = board.find((e) => e.userId === 2)!;

    expect(alice.racePoints[1]).toBe(80);
    expect(alice.racePoints[2]).toBeCloseTo(29.25);
    expect(alice.racePoints[3]).toBe(0);
    expect(alice.totalPoints).toBeCloseTo(109.25);

    // bob misses Race 1 with no prior prediction → 0; Race 2 exact → 80
    expect(bob.racePoints[1]).toBe(0);
    expect(bob.racePoints[2]).toBe(80);
    expect(bob.totalPoints).toBe(80);

    expect(board[0].userId).toBe(1); // alice leads
  });

  it("applies late penalties in the leaderboard", () => {
    const preds = [prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"], true)];
    const board = calculateLeaderboard([R1], [USERS[0]], preds, 2026);
    expect(board[0].totalPoints).toBe(40);
  });

  it("includes users with zero predictions", () => {
    const board = calculateLeaderboard([R1, R2], USERS, [], 2026);
    expect(board).toHaveLength(2);
    expect(board.every((e) => e.totalPoints === 0)).toBe(true);
  });

  it("keeps scheduled races at zero for all users", () => {
    const preds = [prediction(1, 1, "Race 1", ["VER", "NOR", "LEC", "HAM", "PIA"])];
    const board = calculateLeaderboard([R3], [USERS[0]], preds, 2026);
    expect(board[0].totalPoints).toBe(0);
    expect(board[0].racePoints[3]).toBe(0);
  });
});
