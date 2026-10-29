import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LocationSpec } from "../src/spec/schema";
import { ROOT } from "../src/spec/load";

const example = JSON.parse(readFileSync(join(ROOT, "examples/location/classroom.location.json"), "utf8"));

describe("LocationSpec", () => {
  it("例（教室）を読み、既定値を入れる", () => {
    const s = LocationSpec.parse(example);
    expect(s.objects).toHaveLength(12);
    expect(s.assumptions.tableHeight).toBe(0.76);
    const wb = s.objects.find((o) => o.name === "Whiteboard");
    expect(wb).toMatchObject({ method: "back-wall-rect", thickness: 0.03 });
  });
  it("構造線が足りないとエラー", () => {
    const bad = { ...example, structureLines: { backWallCeiling: [[1, 1]], leftWallCeiling: [[1, 1], [2, 2]] } };
    expect(LocationSpec.safeParse(bad).success).toBe(false);
  });
  it("未知の method・点の数の誤りはエラー", () => {
    expect(LocationSpec.safeParse({ ...example, objects: [{ name: "X", type: "t", method: "floating", px: [], confidence: "low" }] }).success).toBe(false);
    expect(LocationSpec.safeParse({ ...example, objects: [{ name: "X", type: "table", method: "table-top", px: [[0, 0]], confidence: "low" }] }).success).toBe(false);
  });
});
