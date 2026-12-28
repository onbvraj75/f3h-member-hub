import { describe, expect, it } from "vitest";
import { heatStep } from "./SectorHeatmap";

describe("heat map colour steps", () => {
  it("maps gains to greens, losses to reds and near-zero to grey", () => {
    expect(heatStep(4.2).tile).toBe("bg-emerald-700");
    expect(heatStep(1).tile).toBe("bg-emerald-400");
    expect(heatStep(0.1).tile).toBe("bg-slate-200");
    expect(heatStep(-0.25).tile).toBe("bg-slate-200");
    expect(heatStep(-0.5).tile).toBe("bg-rose-200");
    expect(heatStep(-2.5).tile).toBe("bg-rose-600");
    expect(heatStep(-9).tile).toBe("bg-rose-700");
  });
});
