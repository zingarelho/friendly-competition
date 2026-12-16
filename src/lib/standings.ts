/**
 * Shared scoring/standings logic.
 *
 * Single source of truth for scoring a user's races, including the
 * carry-forward rule (missing prediction → score the last valid prior
 * prediction with a 50% penalty). Used by BOTH the leaderboard
 * (`calculateLeaderboard`) and the per-user predictions view
 * (`PredictionsView`) so the two can never diverge.
 */

import { calculateDriverBreakdown } from "./scoring";
import type {
  LeaderboardEntry,
  Prediction,
  RaceWithResults,
  ScoredPrediction,
  User,
} from "./types";

export interface UserRaceScore {
  /** The user's own prediction for this race, if any. */
  prediction?: Prediction;
  /** Scored breakdown, present only when the race has results. */
  scored?: ScoredPrediction;
  /** True when points come from a carried-forward prior prediction. */
  isCarryForward: boolean;
  /** Name of the race the picks were carried from (when isCarryForward). */
  carriedFrom?: string;
}

/**
 * Score a single user's single race.
 *
 * Rules:
 * - No results yet → nothing scored.
 * - Own prediction exists → score it (late penalty applies via isLate).
 * - No own prediction, race has results → find the most recent prior race
 *   (by round order) with a prediction and carry it forward with the
 *   missing-prediction penalty. No prior prediction → 0 points.
 */
export function scoreUserRace(
  userId: number,
  race: RaceWithResults,
  races: RaceWithResults[],
  predictions: Prediction[]
): UserRaceScore {
  const pred = predictions.find(
    (p) => p.userId === userId && p.raceName === race.name
  );

  if (race.results.length === 0) {
    return { prediction: pred, isCarryForward: false };
  }

  if (pred) {
    return {
      prediction: pred,
      scored: calculateDriverBreakdown(pred.picks, race.results, pred.isLate, false),
      isCarryForward: false,
    };
  }

  // Carry-forward: walk backwards through prior races (by round order)
  // and use the most recent prediction the user actually submitted.
  const currentIdx = races.findIndex((r) => r.round === race.round);
  for (let i = currentIdx - 1; i >= 0; i--) {
    const prevRace = races[i];
    const prevPred = predictions.find(
      (p) => p.userId === userId && p.raceName === prevRace.name
    );
    if (prevPred) {
      return {
        scored: calculateDriverBreakdown(prevPred.picks, race.results, false, true),
        isCarryForward: true,
        carriedFrom: prevRace.name,
      };
    }
  }

  return { isCarryForward: false };
}

/**
 * Compute the season leaderboard for all users.
 *
 * Applies the same scoring rules as the per-user view, including
 * carry-forward and late penalties. Every finished race contributes
 * points for every user (0 if they have no picks to carry forward).
 */
export function calculateLeaderboard(
  races: RaceWithResults[],
  users: User[],
  predictions: Prediction[],
  season: number
): LeaderboardEntry[] {
  const entries = new Map<number, LeaderboardEntry>();
  for (const user of users) {
    entries.set(user.id, {
      userId: user.id,
      username: user.username,
      season,
      totalPoints: 0,
      racePoints: {},
    });
  }

  // Every race contributes a (possibly zero) score per user.
  for (const race of races) {
    for (const user of users) {
      const entry = entries.get(user.id);
      if (!entry) continue;

      const { scored } = scoreUserRace(user.id, race, races, predictions);
      const points = scored?.finalTotal ?? 0;
      entry.totalPoints += points;
      entry.racePoints[race.round] = points;
    }
  }

  return Array.from(entries.values()).sort(
    (a, b) => b.totalPoints - a.totalPoints
  );
}
