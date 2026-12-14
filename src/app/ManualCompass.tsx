/** 非 AR 的手動奇門方位工具。 */
import { useRef, useState } from "react";
import type { Chart } from "../domain/qimen/types";
import type { AnalysisResult } from "../domain/analysis/eventProfiles";
import { PALACES, sectorCenterDeg, type DirectionDeg } from "../domain/bazhai/bazhai";
import { normalizeDeg } from "../domain/compass/heading";
import { useHeading } from "../sensors/useHeading";
import { CalibrationModal } from "./CalibrationModal";
import { DIRECTION_LABEL, DOOR_MEANING, TONE_TEXT, assessmentFor, palaceFor } from "./qimenView";
import type { AppSettings } from "../storage/storage";

export function ManualCompass(p: { chart: Chart; analysis: AnalysisResult; settings: AppSettings; updateSettings: (patch: Partial<AppSettings>) => void; onClose: () => void; showToast: (msg: string) => void; }) {
  const [manual, setManual] = useState(false);
  const [deg, setDeg] = useState(0);
  const [calOpen, setCalOpen] = useState(false);
  const heading = useHeading(!manual, p.settings.northReference);
  const sensorDeg = heading.state.displayHeading;
  const shown = manual ? deg : sensorDeg;
  const sector = shown !== null ? sectorCenterDeg(shown) : null;
  const palace = palaceFor(p.chart, sector);
  const assessment = assessmentFor(p.analysis, palace);
  const manualDial = useRef<HTMLDivElement>(null);
  return <div className="manual-screen"><header className="manual-head"><button className="icon-btn" onClick={p.onClose} aria-label="返回 AR">‹</button><div><h1>奇門方位</h1><p>{p.chart.term} · {p.chart.dun === "yang" ? "陽" : "陰"}遁{p.chart.ju}局</p></div><span className="chip">非 AR</span></header><div className="manual-body"><div className="manual-card"><div className="manual-deg">{shown !== null ? `${Math.round(shown)}°` : "—"}</div><div className="manual-dir">{sector !== null ? DIRECTION_LABEL[sector] : "等待方位"}</div>{palace && assessment && <><div className={`manual-star ${assessment.favorability}`}>{palace.door} · {TONE_TEXT[assessment.favorability]}</div><p className="manual-desc">{palace.deity} · {palace.stars.join("・")}<br />{DOOR_MEANING[palace.door ?? ""]}</p></>}</div>{manual && <div className="manual-bar"><button className="nudge" onClick={() => setDeg(normalizeDeg(deg - 1))}>−1°</button><input type="range" min={0} max={359} value={deg} onChange={(e) => setDeg(Number(e.target.value))} /><button className="nudge" onClick={() => setDeg(normalizeDeg(deg + 1))}>+1°</button></div>}<div className="manual-wheel">{PALACES.map((def) => { const pl = palaceFor(p.chart, def.deg); const a = assessmentFor(p.analysis, pl); return <button key={def.deg} className={sector === def.deg ? "on" : ""} onClick={() => { setManual(true); setDeg(def.deg); }}><small>{DIRECTION_LABEL[def.deg as DirectionDeg]}</small><b>{pl?.door}</b><span>{a ? TONE_TEXT[a.favorability] : ""}</span></button>; })}</div><div className="btn-row"><button className="btn" onClick={() => setCalOpen(true)}>校正指南針</button><button className="btn primary" onClick={() => { setDeg(shown ?? 0); setManual(!manual); }}>{manual ? "返回感測" : "手動調整"}</button></div><p className="hint manual-note">以手機朝向或手動方位顯示奇門八宮，不偵測空間、家具或住宅坐向。</p></div><CalibrationModal open={calOpen} onClose={() => setCalOpen(false)} calibrateTo={heading.calibrateTo} manualOffsetDeg={heading.manualOffsetDeg} tiltDegraded={heading.state.tiltDegraded} onReset={() => heading.setManualOffsetDeg(0)} showToast={p.showToast} /></div>;
}
