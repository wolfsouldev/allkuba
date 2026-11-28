import { describe, expect, it } from "vitest";
import {
  evenSpacing,
  glassWeightKg,
  minCountForGap,
  mitreAngle,
  mitreFrame,
  sealant,
  slidingWindow,
  toFeetInches,
} from "../src/lib/workshop-calculations";

describe("workshop calculations", () => {
  it("formats feet, inches and fractions", () => {
    expect(toFeetInches(1600)?.text).toBe(`5' 3"`);
    expect(toFeetInches(25.4 * 3.5)?.text).toBe(`3 1/2"`);
    expect(toFeetInches(0)?.text).toBe(`0"`);
    expect(toFeetInches(-1)).toBeNull();
  });
  it("sizes a two-leaf sliding window", () => {
    const w = slidingWindow(1200, 1000, 2, 20, 40, 60)!;
    expect(w.leafW).toBe(610);
    expect(w.leafH).toBe(960);
    expect(w.glassW).toBe(550);
    expect(w.glassH).toBe(900);
    expect(slidingWindow(1200, 1000, 5, 20, 40, 60)).toBeNull();
  });
  it("computes mitre cuts", () => {
    const m = mitreFrame(600, 400, 40, "inner")!;
    expect(m.outerW).toBe(680);
    expect(m.outerH).toBe(480);
    expect(mitreFrame(680, 480, 40, "outer")!.innerW).toBe(600);
    expect(mitreFrame(50, 50, 40, "outer")).toBeNull();
    expect(mitreAngle(4)).toBe(45);
  });
  it("spaces balusters evenly", () => {
    const s = evenSpacing(1000, 9, 12)!;
    expect(s.gap).toBeCloseTo(89.2);
    expect(minCountForGap(1000, 12, 110)).toBe(8);
    expect(evenSpacing(100, 10, 12)).toBeNull();
  });
  it("estimates sealant and glass weight", () => {
    expect(sealant(10, 6, 6)!.ml).toBeCloseTo(360);
    expect(sealant(10, 6, 6)!.whole).toBe(2);
    expect(glassWeightKg(2, 6)).toBe(30);
  });
});
