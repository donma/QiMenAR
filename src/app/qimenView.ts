/** 奇門專用的羅盤呈現適配層；排盤與分析本體保留 QiMenGFun 的純函式。 */
import type { AnalysisResult, DirectionAssessment } from "../domain/analysis/eventProfiles";
import type { Chart, Palace } from "../domain/qimen/types";
import type { DirectionDeg } from "../domain/bazhai/bazhai";

export const DIRECTION_LABEL: Record<DirectionDeg, string> = {
  0: "北", 45: "東北", 90: "東", 135: "東南", 180: "南", 225: "西南", 270: "西", 315: "西北",
};
export const TONE_LABEL = { favorable: "宜", mixed: "參", caution: "慎", neutral: "平", unknown: "—" } as const;
export const TONE_TEXT = { favorable: "吉方", mixed: "吉凶並見", caution: "宜慎", neutral: "平", unknown: "未判定" } as const;

export function palaceFor(chart: Chart, deg: DirectionDeg | null): Palace | null {
  if (deg === null) return null;
  const map: Record<DirectionDeg, number> = { 0: 1, 45: 8, 90: 3, 135: 4, 180: 9, 225: 2, 270: 7, 315: 6 };
  return chart.palaces.find((p) => p.id === map[deg]) ?? null;
}
export function assessmentFor(analysis: AnalysisResult, palace: Palace | null): DirectionAssessment | null {
  return palace ? analysis.directions.find((d) => d.palaceId === palace.id) ?? null : null;
}
export function primaryName(palace: Palace | null): string { return palace?.door ?? palace?.stars[0] ?? "中宮"; }
export function isFavorable(assessment: DirectionAssessment | null): boolean { return assessment?.favorability === "favorable"; }

export const DOOR_MEANING: Record<string, string> = {
  開門: "開拓、通達、公開行動，適合開展與合作之象。",
  休門: "休養、調整、會面，取安頓與從容之象。",
  生門: "生發、經營、資源流動，取生機與成長之象。",
  傷門: "行動與競爭並見，宜注意損耗、急躁與摩擦。",
  杜門: "閉藏、專注、守密，適合研究與靜修之象。",
  景門: "表達、形象、文書與展示，亦宜分辨虛實。",
  死門: "收束、停滯之象，行動前宜重新檢視條件。",
  驚門: "驚動、口舌與變動之象，宜保留彈性、避免倉促。",
};
export const STAR_MEANING: Record<string, string> = {
  天蓬: "探索與變動", 天芮: "照護與學習", 天沖: "行動與突破", 天輔: "文教與輔佐",
  天禽: "中正與統合", 天心: "明辨與規劃", 天柱: "言語與支柱", 天任: "承擔與經營", 天英: "表現與文明",
};
export function formatChartTime(ms: number, timezone: string): string {
  return new Intl.DateTimeFormat("zh-TW", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));
}
