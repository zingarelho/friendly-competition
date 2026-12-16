import { describe, it, expect } from "vitest";
import { calculatePoints, calculateDriverBreakdown, getPointsForPosition } from "../scoring";
import type { RaceResult } from "../types";

const RESULTS: RaceResult[] = [
  { id: "VER", points: 25 },
  { id: "NOR", points: 18 },
  { id: "LEC", points: 15 },
  { id: "HAM", points: 12 },
  { id: "PIA", points: 10 },
];

describe("calculatePoints", () => {
  it("gives full points for every driver in the exact position", () => {
    expect(calculatePoints(["VER", "NOR", "LEC", "HAM", "PIA"], RESULTS)).toBe(80);
  });

  it("gives half points for a driver in the top 5 but wrong position", () => {
    // VER predicted P2 (actually P1): half of 25 = 12.5; NOR predicted P1
    // (actually P2): half of 18 = 9; rest exact.
    expect(calculatePoints(["NOR", "VER", "LEC", "HAM", "PIA"], RESULTS)).toBe(
      12.5 + 9 + 15 + 12 + 10
    );
  });

  it("gives zero for drivers outside the top 5", () => {
    expect(calculatePoints(["ALO", "GAS", "HUL", "OCO", "MAG"], RESULTS)).toBe(0);
  });

  it("only scores the first 5 picks", () => {
    expect(calculatePoints(["VER", "NOR", "LEC", "HAM", "PIA", "RUS"], RESULTS)).toBe(80);
  });

  it("applies the late penalty (50%)", () => {
    expect(calculatePoints(["VER", "NOR", "LEC", "HAM", "PIA"], RESULTS, true)).toBe(40);
  });

  it("applies the missing-prediction penalty (50%)", () => {
    expect(calculatePoints(["VER", "NOR", "LEC", "HAM", "PIA"], RESULTS, false, true)).toBe(40);
  });

  it("returns 0 for empty prediction or empty results", () => {
    expect(calculatePoints([], RESULTS)).toBe(0);
    expect(calculatePoints(["VER"], [])).toBe(0);
  });

  it("is unaffected by extra results beyond position 5", () => {
    const results6 = [...RESULTS, { id: "RUS", points: 8 }];
    expect(calculatePoints(["VER", "NOR", "LEC", "HAM", "PIA"], results6)).toBe(80);
  });
});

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

describe("calculateDriverBreakdown", () => {
  it("matches calculatePoints totals", () => {
    const picks = ["NOR", "VER", "LEC", "HAM", "PIA"];
    expect(calculateDriverBreakdown(picks, RESULTS).finalTotal).toBe(
      calculatePoints(picks, RESULTS)
    );
  });

  it("marks correct positions and reports actual position for near misses", () => {
    const { breakdown } = calculateDriverBreakdown(["NOR", "VER", "LEC", "HAM", "PIA"], RESULTS);
    expect(breakdown[0]).toMatchObject({ pos: 1, driver: "NOR", earned: 9, detail: "In top 5 (actual P2)" });
    expect(breakdown[1]).toMatchObject({ pos: 2, driver: "VER", earned: 12.5, detail: "In top 5 (actual P1)" });
    expect(breakdown[2]).toMatchObject({ pos: 3, driver: "LEC", earned: 15, detail: "Correct P3" });
  });

  it("flags missing predictions in the result", () => {
    const result = calculateDriverBreakdown(["VER"], RESULTS, false, true);
    expect(result.isMissing).toBe(true);
    expect(result.finalTotal).toBe(12.5);
  });

  it("returns zeros for empty inputs", () => {
    const empty = calculateDriverBreakdown([], RESULTS);
    expect(empty).toEqual({ breakdown: [], subtotal: 0, finalTotal: 0, isLate: false, isMissing: false });
  });
});
