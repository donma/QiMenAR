/** 九宮分析、事件取用神、時間切片與年命落宮。 */
import type { Chart, PalaceId } from "../../domain/qimen/types";
import type { DirectionDeg } from "../../domain/bazhai/bazhai";
import type { AnalysisResult } from "../../domain/analysis/eventProfiles";
import { EVENT_PROFILES } from "../../domain/analysis/eventProfiles";
import { GRID_SOUTH_UP, PALACES } from "../../domain/qimen/tables";
import { analyzeYearLife } from "../../domain/analysis/yearLife";
import type { AppSettings, Person } from "../../storage/storage";
import { BottomSheet } from "../ui";
import { DIRECTION_LABEL, TONE_LABEL, formatChartTime } from "../qimenView";

export function AnalysisSheet(p: {
  open: boolean; onClose: () => void; chart: Chart; analysis: AnalysisResult;
  person: Person | null; settings: AppSettings; updateSettings: (patch: Partial<AppSettings>) => void;
}) {
  const yearLife = analyzeYearLife({ date: p.person?.birthDate ?? null, time: p.person?.birthTime ?? null, timezone: p.settings.timezone }, p.chart);
  return <BottomSheet open={p.open} onClose={p.onClose} title="九宮時盤" subtitle={`${p.chart.term}・${p.chart.dun === "yang" ? "陽" : "陰"}遁${p.chart.ju}局 · ${formatChartTime(p.chart.input.instantMs, p.settings.timezone)}`}>
    <div className="analysis-pillars">{Object.entries(p.chart.pillars).map(([k, v]) => <div key={k}><span>{{ year: "年", month: "月", day: "日", hour: "時" }[k]}</span><b>{v}</b></div>)}</div>
    <div className="event-selector">{EVENT_PROFILES.map((e) => <button className={p.settings.event === e.id ? "on" : ""} key={e.id} onClick={() => p.updateSettings({ event: e.id })}>{e.label}</button>)}</div>
    <div className="qimen-grid">
      {GRID_SOUTH_UP.flat().map((id) => {
        const palace = p.chart.palaces.find((x) => x.id === id)!;
        const def = PALACES.find((x) => x.id === id)!;
        const assessment = p.analysis.directions.find((x) => x.palaceId === id);
        const life = yearLife.candidates.some((c) => c.palaceId === id);
        return <div key={id} className={`qimen-cell tone-${assessment?.favorability ?? "unknown"} ${life ? "year-life" : ""}`}>
          <div className="qimen-cell-top"><span>{def.deg !== null ? DIRECTION_LABEL[def.deg as DirectionDeg] : "中宮"} · {def.short}</span><b>{assessment ? TONE_LABEL[assessment.favorability] : "中"}</b></div>
          <small>{palace.deity ?? "值符中宮"}{life && <em> 年命</em>}</small>
          <strong>{palace.door ?? palace.stars.join("")}</strong>
          <span className="qimen-stars">{palace.stars.join("・")}</span>
          <div className="qimen-stems"><b>{palace.heavenStems.join("")}</b><span>{palace.earthStems.join("")}</span></div>
          <small className="cell-markers">{palace.markers.join(" · ")}</small>
        </div>;
      })}
    </div>
    <p className="hint grid-hint">南上北下 · 天盤干為亮色，地盤干為次色 · 點選 AR 扇區可看完整解讀</p>
    <div className="analysis-note"><b>事件取用神</b><p>{p.analysis.note}</p></div>
    <div className="set-section time-section"><h3>時光切片</h3><div className="time-controls"><button className="btn" onClick={() => p.updateSettings({ timeOffsetMin: p.settings.timeOffsetMin - 120 })}>− 2 小時</button><button className="btn" onClick={() => p.updateSettings({ timeOffsetMin: p.settings.timeOffsetMin - 20 })}>− 20 分</button><button className="btn" onClick={() => p.updateSettings({ timeOffsetMin: p.settings.timeOffsetMin + 20 })}>＋ 20 分</button><button className="btn" onClick={() => p.updateSettings({ timeOffsetMin: p.settings.timeOffsetMin + 120 })}>＋ 2 小時</button></div><button className="text-btn" disabled={p.settings.timeOffsetMin === 0} onClick={() => p.updateSettings({ timeOffsetMin: 0 })}>回到現在{p.settings.timeOffsetMin !== 0 && `（目前 ${p.settings.timeOffsetMin > 0 ? "+" : ""}${p.settings.timeOffsetMin} 分）`}</button></div>
    <div className="analysis-note"><b>值符與值使</b><p>值符 {p.chart.dutyStar} · 值使 {p.chart.dutyDoor} · 旬首 {p.chart.xunHead} · 旬空 {p.chart.emptyBranches.join("、")}</p></div>
    <div className="analysis-note"><b>年命落宮（選用）</b><p>{p.person ? `${p.person.name}｜${yearLife.reason}` : "尚未建立人物。可在設定中新增人物，以出生年干對照此盤；不影響時盤本身。"}</p>{yearLife.candidates.map((c) => <span className="mini-tag" key={`${c.palaceId}-${c.layer}`}>{c.palaceId}宮 · {c.layer} · {c.reason}</span>)}</div>
    <p className="hint">排盤：hour-zhuan-chaibu-v1@1.0.0。吉凶為具名產品規則下的傳統象意整理，不採用未驗證的門迫、擊刑、入墓等進階格局，不作結果保證。</p>
  </BottomSheet>;
}
