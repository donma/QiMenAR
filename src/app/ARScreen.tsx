import { useCallback, useEffect, useRef, useState } from "react";
import { BOUNDARY_WARN_DEG, PALACES, type DirectionDeg } from "../domain/bazhai/bazhai";
import { boundaryDistanceDeg, normalizeDeg } from "../domain/compass/heading";
import type { Chart } from "../domain/qimen/types";
import type { AnalysisResult } from "../domain/analysis/eventProfiles";
import { EVENT_PROFILES } from "../domain/analysis/eventProfiles";
import { useHeading } from "../sensors/useHeading";
import { useStableSector } from "../sensors/useStableSector";
import { requestOrientationPermission, type SensorPermission } from "../sensors/deviceOrientation";
import { VRScene } from "../vr/scene";
import { capturePair } from "../capture/capture";
import { makeCaptureRecord, photoFileName } from "../capture/record";
import { downloadBlob } from "../export/exporter";
import { putPhoto, putRecord, uuid, type AppSettings, type Person } from "../storage/storage";
import { BottomSheet } from "./ui";
import { CalibrationModal, signedOffset } from "./CalibrationModal";
import { ARStopped, type ARStopReasons } from "./ARStopped";
import type { SheetKind } from "./types";
import { DIRECTION_LABEL, DOOR_MEANING, STAR_MEANING, TONE_LABEL, TONE_TEXT, assessmentFor, formatChartTime, palaceFor, primaryName } from "./qimenView";

export interface ARScreenProps {
  person: Person | null;
  chart: Chart;
  analysis: AnalysisResult;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  openSheet: (kind: SheetKind) => void;
  appSheetOpen: boolean;
  initialSensorPermission: SensorPermission;
  requestSensor: () => Promise<void>;
  showToast: (msg: string) => void;
  onCaptureSaved: () => void;
}
type CameraBlock = NonNullable<ARStopReasons["camera"]>;

export function ARScreen(p: ARScreenProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<VRScene | null>(null);
  const [camState, setCamState] = useState("idle");
  const [camBlock, setCamBlock] = useState<CameraBlock | null>(null);
  const [sector, setSector] = useState<DirectionDeg | null>(null);
  const [calOpen, setCalOpen] = useState(false);
  const [capturePending, setCapturePending] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [preview, setPreview] = useState(0);
  const [previewMode, setPreviewMode] = useState(p.initialSensorPermission === "unsupported");
  const [immersive, setImmersive] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const lastGoodHeading = useRef<number | null>(null);
  const appSheetOpenRef = useRef(p.appSheetOpen);
  appSheetOpenRef.current = p.appSheetOpen;
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);

  const sensorBlocked = p.initialSensorPermission === "denied";
  const stopped = sensorBlocked && !previewMode;
  const heading = useHeading(!stopped && !previewMode && p.initialSensorPermission === "granted", p.settings.northReference);
  const hs = heading.state;
  const declination = p.settings.northReference === "true" ? p.settings.declinationDeg : 0;
  const adjustedHeading = hs.displayHeading !== null ? normalizeDeg(hs.displayHeading + declination) : null;
  const sensorLive = adjustedHeading !== null && hs.quality !== "unavailable";
  const trusted = sensorLive && !hs.tiltDegraded && hs.quality !== "uncertain";
  if (sensorLive && !hs.tiltDegraded && adjustedHeading !== null) lastGoodHeading.current = adjustedHeading;
  const viewHeading = previewMode ? preview : hs.tiltDegraded && lastGoodHeading.current !== null ? lastGoodHeading.current : adjustedHeading;
  const stableSector = useStableSector(viewHeading, hs.tiltDegraded || (!sensorLive && !previewMode));
  const palace = palaceFor(p.chart, stableSector);
  const assessment = assessmentFor(p.analysis, palace);
  const boundaryDist = viewHeading !== null ? boundaryDistanceDeg(viewHeading) : null;
  const nearBoundary = trusted && boundaryDist !== null && boundaryDist <= BOUNDARY_WARN_DEG;
  const offsetActive = Math.abs(((heading.manualOffsetDeg + 540) % 360) - 180) >= 0.5;

  const startCam = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene || document.hidden) return;
    try {
      setCamState("starting");
      const ok = await scene.startCamera();
      setCamState(ok ? "running" : "idle");
      if (ok) setCamBlock(null);
    } catch (e) {
      const name = (e as DOMException)?.name ?? "failed";
      setCamState("failed");
      setCamBlock(name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "missing" : name === "NotReadableError" || name === "AbortError" ? "occupied" : "failed");
      setPreviewMode(true);
      p.showToast("無法開啟實景相機，已切換互動預覽；可點「開啟實景」重試");
    }
  }, [p.showToast]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || stopped) return;
    const scene = new VRScene(host, { onTapSector: (deg) => { if (!appSheetOpenRef.current) setSector(deg); } });
    scene.cam.onEnded = () => { setCamState("ended"); p.showToast("相機畫面中斷，可點上方狀態重新開啟"); };
    sceneRef.current = scene;
    scene.start();
    return () => { scene.dispose(); sceneRef.current = null; };
  }, [stopped, p.showToast]);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || stopped) return;
    if (previewMode) { scene.stopCamera(); setCamState("idle"); }
    else void startCam();
  }, [previewMode, stopped, startCam]);
  useEffect(() => {
    sceneRef.current?.setInput({ heading: previewMode ? null : viewHeading, dim: !previewMode && (!sensorLive || (hs.quality === "uncertain" && !hs.tiltDegraded)), chart: p.chart, analysis: p.analysis, fovLongDeg: p.settings.fovLongDeg, preview: previewMode, selectedSector: sector });
  });
  useEffect(() => {
    const onVis = () => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (document.hidden) { scene.pause(); scene.stopCamera(); setCamState("idle"); }
      else if (!stopped) {
        scene.start();
        if (!previewMode) void startCam();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [stopped, previewMode, startCam]);

  useEffect(() => {
    if (sector === null) return;
    history.pushState({ qimenar: "sector" }, "");
    const onPop = () => setSector(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [sector]);
  useEffect(() => { if (p.appSheetOpen && sector !== null) setSector(null); }, [p.appSheetOpen, sector]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setSector(null); setCalOpen(false); setImmersive(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const closeSector = useCallback(() => {
    setSector(null);
    if (history.state?.qimenar === "sector") history.back();
  }, []);

  const capture = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene || capturePending) return;
    // 相機未就緒（桌機預覽）時以暗色底替代實景，仍輸出完整奇門盤合成照
    let frame = scene.captureFrame();
    if (!frame) {
      frame = document.createElement("canvas");
      frame.width = 1080; frame.height = 1620;
      const fc = frame.getContext("2d");
      if (fc) {
        const g = fc.createLinearGradient(0, 0, 0, frame.height);
        g.addColorStop(0, "#0d2033"); g.addColorStop(0.55, "#071426"); g.addColorStop(1, "#030a16");
        fc.fillStyle = g; fc.fillRect(0, 0, frame.width, frame.height);
      }
    }
    setCapturePending(true);
    try {
      // 預覽無相機時以深藍底合成；保存的 raw 標記為預覽，不冒充真實攝影
      const isSyntheticPreview = scene.cam.state !== "running";
      const now = new Date();
      const good = assessment?.favorability === "favorable";
      const info = {
        headline: `奇門遁甲 AR｜${p.chart.term}・${p.chart.dun === "yang" ? "陽" : "陰"}遁${p.chart.ju}局${isSyntheticPreview ? "・互動預覽" : ""}`,
        main: palace && viewHeading !== null ? `${Math.round(viewHeading) % 360}° ${DIRECTION_LABEL[stableSector!]}　${primaryName(palace)}（${TONE_TEXT[assessment!.favorability]}）` : "方位未確認",
        meta: `${formatChartTime(p.chart.input.instantMs, p.settings.timezone)}｜${p.chart.pillars.day}日 ${p.chart.pillars.hour}時｜${p.settings.northReference === "true" ? "真北" : "磁北"}`,
        warn: nearBoundary && boundaryDist !== null ? `接近方位交界（距邊界 ${boundaryDist.toFixed(1)}°）` : undefined,
        tone: (assessment ? good ? "good" : assessment.favorability === "caution" ? "bad" : "none" : "none") as "good" | "bad" | "none",
      };
      const pair = await capturePair(frame, scene.captureState(), info);
      const rawId = uuid(); const arId = uuid();
      await putPhoto(rawId, pair.raw, "image/jpeg", "raw");
      await putPhoto(arId, pair.ar, "image/jpeg", "ar");
      await putRecord(makeCaptureRecord({
        id: uuid(), rawId, arId, personId: p.person?.id ?? null, now,
        title: palace ? `${DIRECTION_LABEL[stableSector!]}・${primaryName(palace)}` : "奇門實景",
        azimuthRaw: hs.rawHeading, azimuthDisplay: viewHeading !== null ? Math.round(viewHeading * 10) / 10 : null,
        source: isSyntheticPreview ? "manual" : hs.displayHeading !== null ? "sensor" : "none",
        northReference: p.settings.northReference, palace: palace ? `${palace.id}宮` : "—", star: palace?.door ?? "",
        quality: previewMode ? "valid" : hs.quality, nearBoundary, stickerCount: 0, detectionState: "heading-ref",
        chart: { instant: new Date(p.chart.input.instantMs).toISOString(), hash: p.chart.hash, profile: "hour-zhuan-chaibu-v1@1.0.0", dun: p.chart.dun, ju: p.chart.ju, term: p.chart.term, pillars: p.chart.pillars, event: p.analysis.event },
      }));
      p.onCaptureSaved();
      if (p.settings.autoDownload) downloadBlob(photoFileName(now, "ar"), pair.ar);
      p.showToast(isSyntheticPreview ? "已保存奇門盤預覽與盤局紀錄（非實景照片）" : "已保存原始實景與奇門 AR 合成照");
    } catch (e) { p.showToast(`拍照失敗：${(e as Error).message}`); }
    finally { setCapturePending(false); }
  }, [capturePending, assessment, palace, viewHeading, stableSector, nearBoundary, boundaryDist, hs, p]);

  if (stopped) return <div className="scene scene-stopped"><ARStopped reasons={{ sensor: "denied", camera: camBlock ?? undefined }} retrying={retrying} onRetryCamera={() => setCamBlock(null)} onRetrySensor={async () => { setRetrying(true); try { if (await requestOrientationPermission() === "granted") window.location.reload(); } finally { setRetrying(false); } }} openSheet={p.openSheet} onPreview={() => setPreviewMode(true)} /></div>;

  const camRunning = camState === "running";
  const selPalace = palaceFor(p.chart, sector);
  const selAssessment = assessmentFor(p.analysis, selPalace);
  const eventProfile = EVENT_PROFILES.find((e) => e.id === p.settings.event)!;
  const sensorText = previewMode ? "預覽模式" : hs.tiltDegraded ? "朝向不穩" : hs.semantic === "relative-euler" ? "需校正" : hs.quality === "unavailable" ? "等待感測" : hs.quality === "uncertain" ? "感測弱" : "方位已連線";
  const direction = stableSector !== null ? DIRECTION_LABEL[stableSector] : "—";
  const hint = !previewMode && !sensorLive ? "轉動手機以啟動方位感測；或切換預覽模式拖曳環視。" : "";

  return <div key="ar" className={`scene ${camRunning ? "has-video" : ""} ${immersive ? "is-immersive" : ""}`} ref={hostRef}>
    <div className="scene-media" />
    <div className="scene-tint" /><div className="scene-haze" /><div className="scene-vignette" />
    <div className="scene-scrim top" /><div className="scene-scrim bottom" />
    <div className="scene-grain" />
    <header className="ar-top">
      <button className="brand-lockup" onClick={() => p.openSheet("settings")} aria-label="奇門設定">
        <span className="brand-sigil"><i>奇</i></span><span><b>奇門遁甲</b><small>QIMEN · AR</small></span>
      </button>
      <div className="heading-hud">
        <div className="heading-hud-main"><span className="heading-deg">{viewHeading !== null ? `${Math.round(viewHeading) % 360}°` : "—"}</span><span className="heading-dir">{direction}</span></div>
        <div className="heading-hud-sub">{previewMode ? "手動環視" : hs.tiltDegraded ? "方位已凍結" : p.settings.northReference === "true" ? "真北" : "磁北"}{offsetActive && ` · ${signedOffset(heading.manualOffsetDeg)}`}</div>
      </div>
      <button className="icon-btn top-gear" aria-label="切換沉浸顯示" onClick={() => setImmersive(!immersive)}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /></svg></button>
    </header>
    <div className="chart-ribbon">
      <span className="chart-live"><i />{p.chart.term}</span><b>{p.chart.dun === "yang" ? "陽遁" : "陰遁"} <em>{p.chart.ju}</em> 局</b><span className="chart-yuan">{p.chart.yuan === "upper" ? "上元" : p.chart.yuan === "middle" ? "中元" : "下元"}</span>
      <span className="chart-pillars">{p.chart.pillars.day} 日　{p.chart.pillars.hour} 時</span>
    </div>
    <div className="status-chips">
      <button className={`chip chip-btn ${previewMode || hs.quality === "valid" ? "good" : "warn"}`} onClick={() => setPreviewMode(!previewMode)}>{sensorText}</button>
      <button className={`chip chip-btn ${camRunning ? "good" : ""}`} onClick={() => { setPreviewMode(false); void startCam(); }}>{camRunning ? "實景" : "開啟實景"}</button>
      <button className="chip chip-btn" onClick={() => setCalOpen(true)}>校正</button>
    </div>
    {hint && <div className="ar-desc">{hint}</div>}
    {p.initialSensorPermission === "prompt" && !previewMode && <div className="sensor-prompt glass glass-strong"><span className="eyebrow">SPATIAL AWARENESS</span><b>啟動你的時空座標</b><p>允許「動作與方向」，讓奇門盤隨手機真實轉動。</p><button className="btn primary" onClick={() => void p.requestSensor()}>啟用方向感測</button><button className="text-btn" onClick={() => setPreviewMode(true)}>先以預覽模式探索</button></div>}
    {previewMode && <div className="preview-hint">拖曳環視 · 點擊宮位解讀</div>}
    <div className="focus-reticle" aria-hidden="true"><i /><i /><i /><i /></div>
    <div className={`event-dock ${eventOpen ? "is-open" : ""}`} aria-label="事件取用神">
      <button className="event-current" onClick={() => setEventOpen(!eventOpen)} aria-expanded={eventOpen}><i />{eventProfile.label}<span>{eventOpen ? "×" : "⌄"}</span></button>
      {eventOpen && <div className="event-options">{EVENT_PROFILES.map((e) => <button key={e.id} className={p.settings.event === e.id ? "on" : ""} onClick={() => { p.updateSettings({ event: e.id }); setEventOpen(false); }}>{e.label}</button>)}</div>}
    </div>
    <div className="direction-readout">
      <span className="readout-label">正對方位 · {direction}{palace ? ` ${palace.id}宮` : ""}</span>
      <div className="readout-main"><b>{palace ? primaryName(palace) : "等待方位"}</b><i className={`tone-${assessment?.favorability ?? "unknown"}`}>{assessment ? TONE_LABEL[assessment.favorability] : "—"}</i></div>
      <div className="readout-meta">{palace ? `${palace.stars.join("・")}　${palace.deity ?? ""}　天 ${palace.heavenStems.join("")} / 地 ${palace.earthStems.join("")}` : "轉動裝置，讓宮位顯影"}</div>
      {palace && <button className="readout-more" onClick={() => setSector(stableSector)} aria-label="查看宮位解讀">宮位解讀 <span>↗</span></button>}
    </div>
    <footer className="ar-bottom">
      <button className="ar-round" onClick={() => p.openSheet("records")} aria-label="紀錄"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="17" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m3 18 5-4 4 3 4-5 5 6" /></svg><span>紀錄</span></button>
      <button className={`shutter ${capturePending ? "is-busy" : ""}`} onClick={() => void capture()} disabled={capturePending} aria-label="拍照"><span className="shutter-ring"><span className="shutter-core"><i /></span></span><span className="shutter-label">{capturePending ? "顯影中" : "留影"}</span></button>
      <button className="ar-round" onClick={() => p.openSheet("analysis")} aria-label="九宮分析"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg><span>九宮</span></button>
    </footer>
    <BottomSheet key={sector ?? "none"} open={sector !== null && selPalace !== null} onClose={closeSector} title={selPalace && sector !== null ? `${DIRECTION_LABEL[sector]}・${PALACES.find((x) => x.deg === sector)?.name ?? ""}${selPalace.id}宮` : "宮位資訊"} subtitle={selAssessment ? `${eventProfile.label} · ${TONE_TEXT[selAssessment.favorability]}` : undefined}>
      {selPalace && selAssessment && <div className="track-detail palace-detail">
        <div className="palace-hero"><span className={`tone-${selAssessment.favorability}`}>{TONE_LABEL[selAssessment.favorability]}</span><h3>{primaryName(selPalace)}</h3><small>{selPalace.deity}</small></div>
        <p className="track-desc">{DOOR_MEANING[selPalace.door ?? ""] ?? "中宮統合之象。"}</p>
        <div className="track-grid"><div><span>九星</span><b>{selPalace.stars.join("、")}</b></div><div><span>八神</span><b>{selPalace.deity ?? "—"}</b></div><div><span>天盤干</span><b>{selPalace.heavenStems.join("、")}</b></div><div><span>地盤干</span><b>{selPalace.earthStems.join("、")}</b></div></div>
        <h3>取用神與象意</h3>
        <ul className="reason-list">{selAssessment.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        {selPalace.markers.length > 0 && <div className="palace-markers">{selPalace.markers.map((m) => <span key={m}>{m}</span>)}</div>}
        <p className="track-note">{selPalace.stars.map((s) => `${s}：${STAR_MEANING[s] ?? "傳統星意"}`).join("；")}。此為傳統文化參考，不是結果預測。</p>
        <div className="track-actions"><button className="btn primary" onClick={() => { closeSector(); setCalOpen(true); }}>校正方位</button><button className="btn" onClick={closeSector}>關閉</button></div>
      </div>}
    </BottomSheet>
    <CalibrationModal open={calOpen} onClose={() => setCalOpen(false)} calibrateTo={heading.calibrateTo} manualOffsetDeg={heading.manualOffsetDeg} tiltDegraded={hs.tiltDegraded} onReset={() => heading.setManualOffsetDeg(0)} showToast={p.showToast} />
    <div className="preview-drag-layer" aria-hidden="true" onPointerDown={(e) => { if (!previewMode) return; drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x; const dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) < 2) return; drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; sceneRef.current?.previewBy(-dx * 0.18, dy * 0.12); setPreview((v) => normalizeDeg(v - dx * 0.18)); }} onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) { const hit = sceneRef.current?.hitTest(e.clientX, e.clientY); if (hit !== null && hit !== undefined) setSector(hit); } }} onPointerCancel={() => { drag.current = null; }} />
    <div className="visually-hidden" role="status">{palace && assessment ? `${direction} ${primaryName(palace)} ${TONE_TEXT[assessment.favorability]}` : ""}</div>
  </div>;
}
