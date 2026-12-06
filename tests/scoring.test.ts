import { describe, expect, it } from "vitest";
import { calculatePoints, calculateDriverBreakdown, getPointsForPosition } from "@/lib/scoring";
import type { RaceResult } from "@/lib/types";

// Official race results: top 5 finishers with their F1 points
const results: RaceResult[] = [
  { id: "VER", points: 25 },
  { id: "NOR", points: 18 },
  { id: "ALO", points: 15 },
  { id: "HAM", points: 12 },
  { id: "LEC", points: 10 },
  { id: "PIA", points: 8 },
];

describe("getPointsForPosition", () => {
  it("returns F1 points for podium positions", () => {
    expect(getPointsForPosition(1)).toBe(25);
    expect(getPointsForPosition(2)).toBe(18);
    expect(getPointsForPosition(3)).toBe(15);
  });

  it("returns 0 for unknown positions", () => {
    expect(getPointsForPosition(99)).toBe(0);
  });
});

describe("calculatePoints", () => {
  it("returns 0 for empty prediction or results", () => {
    expect(calculatePoints([], results)).toBe(0);
    expect(calculatePoints(["VER"], [])).toBe(0);
  });

  it("awards full points for exact position matches", () => {
    // Perfect top-5 prediction
    expect(calculatePoints(["VER", "NOR", "ALO", "HAM", "LEC"], results)).toBe(25 + 18 + 15 + 12 + 10);
  });

  it("awards half points when predicted driver finishes elsewhere in top 5", () => {
    // NOR picked P1 but actually finished P2 (18 pts) -> half = 9
    // VER picked P2 but actually finished P1 (25 pts) -> half = 12.5
    expect(calculatePoints(["NOR", "VER"], results)).toBe(9 + 12.5);
  });

  it("awards 0 for drivers outside the top 5", () => {
    expect(calculatePoints(["PIA", "TSU"], results)).toBe(0);
  });

  it("halves the total for late submissions", () => {
    const onTime = calculatePoints(["VER", "NOR", "ALO", "HAM", "LEC"], results);
    const late = calculatePoints(["VER", "NOR", "ALO", "HAM", "LEC"], results, true);
    expect(late).toBe(onTime * 0.5);
  });

  it("halves the total for missing predictions flagged after the fact", () => {
    const missing = calculatePoints(["VER", "NOR", "ALO", "HAM", "LEC"], results, false, true);
    expect(missing).toBe(40);
  });

  it("ignores predictions longer than 5 picks", () => {
    expect(calculatePoints(["VER", "NOR", "ALO", "HAM", "LEC", "PIA"], results)).toBe(80);
  });
});

describe("calculateDriverBreakdown", () => {
  it("produces a per-driver breakdown matching calculatePoints", () => {
    const prediction = ["NOR", "VER", "TSU", "HAM", "LEC"];
    const scored = calculateDriverBreakdown(prediction, results);

    expect(scored.breakdown).toHaveLength(5);
    expect(scored.breakdown[0]).toMatchObject({ pos: 1, driver: "NOR", earned: 9 });
    expect(scored.breakdown[1]).toMatchObject({ pos: 2, driver: "VER", earned: 12.5 });
    expect(scored.breakdown[2]).toMatchObject({ pos: 3, driver: "TSU", earned: 0, detail: "Not in top 5" });
    expect(scored.breakdown[3]).toMatchObject({ pos: 4, driver: "HAM", earned: 12, detail: "Correct P4" });

    const sum = scored.breakdown.reduce((acc, b) => acc + b.earned, 0);
    expect(scored.subtotal).toBe(sum);
    expect(scored.finalTotal).toBe(sum);
    // Consistency with calculatePoints
    expect(scored.finalTotal).toBe(calculatePoints(prediction, results));
  });

  it("applies the late penalty to finalTotal but not subtotal", () => {
    const scored = calculateDriverBreakdown(["VER", "NOR", "ALO", "HAM", "LEC"], results, true);
    expect(scored.isLate).toBe(true);
    expect(scored.finalTotal).toBe(scored.subtotal * 0.5);
  });

  it("returns an empty breakdown for empty inputs", () => {
    expect(calculateDriverBreakdown([], results)).toEqual({
      breakdown: [],
      subtotal: 0,
      finalTotal: 0,
      isLate: false,
      isMissing: false,
    });
  });
});
