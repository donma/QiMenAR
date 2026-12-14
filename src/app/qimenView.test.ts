import { test, expect } from "vitest";
import { PALACES } from "../domain/bazhai/bazhai";
import { palaceFor, DIRECTION_LABEL, TONE_LABEL } from "./qimenView";
import { computeHourChart, HOUR_PROFILE_ID } from "../domain/qimen/hourEngine";
import { analyzeChart } from "../domain/analysis/eventProfiles";

test("奇門八宮角度與原引擎 PALACES 一致，且中五不佔水平方位", () => {
  const result = computeHourChart({ instantMs: Date.UTC(2026, 0, 5, 8, 24), timezone: "Asia/Taipei", basis: "civil", profileId: HOUR_PROFILE_ID });
  if (result.status !== "ok") throw new Error("chart failed");
  const analysis = analyzeChart(result.chart, "general");
  for (const def of PALACES) {
    const palace = palaceFor(result.chart, def.deg);
    expect(palace).not.toBeNull();
    expect(palace!.id).not.toBe(5);
    expect(DIRECTION_LABEL[def.deg]).toBeTruthy();
    expect(analysis.directions.find((d) => d.palaceId === palace!.id)).toBeTruthy();
  }
  expect(palaceFor(result.chart, null)).toBeNull();
  expect(TONE_LABEL.favorable).toBe("宜");
  expect(TONE_LABEL.caution).toBe("慎");
});
