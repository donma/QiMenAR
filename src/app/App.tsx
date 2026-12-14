import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computeHourChart, HOUR_PROFILE_ID } from "../domain/qimen/hourEngine";
import { analyzeChart } from "../domain/analysis/eventProfiles";
import type { Chart } from "../domain/qimen/types";
import { detectCapabilities, requestOrientationPermission, type SensorPermission } from "../sensors/deviceOrientation";
import { deleteRecordWithPhotos, getPhoto, listRecords, loadLS, saveLS, uuid, type AppSettings, type LSData, type Person, type PhotoRecordMeta } from "../storage/storage";
import { ARScreen } from "./ARScreen";
import { Onboarding } from "./Onboarding";
import { ManualCompass } from "./ManualCompass";
import { PersonSheet } from "./sheets/PersonSheet";
import { RecordsSheet } from "./sheets/RecordsSheet";
import { SettingsSheet } from "./sheets/SettingsSheet";
import { AnalysisSheet } from "./sheets/AnalysisSheet";
import { PhotoDetailModal } from "./sheets/PhotoDetail";
import type { SheetKind } from "./types";

export type Modal = SheetKind | { kind: "photo"; photoId: string } | null;

export default function App() {
  const [ls, setLs] = useState<LSData>(() => loadLS());
  const [entered, setEntered] = useState(() => localStorage.getItem("qimen-ar.entered") === "1");
  const [modal, setModal] = useState<Modal>(null);
  const [sensorPermission, setSensorPermission] = useState<SensorPermission>(() => {
    const caps = detectCapabilities();
    if (!caps.hasDeviceOrientation) return "unsupported";
    return caps.hasRequestPermission ? "prompt" : "granted";
  });
  const [toast, setToast] = useState<string | null>(null);
  const [records, setRecords] = useState<PhotoRecordMeta[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<number | undefined>(undefined);
  const urlsRef = useRef<string[]>([]);

  const showToast = useCallback((msg: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const persist = useCallback((next: LSData) => {
    setLs(next);
    try { saveLS(next); } catch { showToast("無法寫入本機儲存空間"); }
  }, [showToast]);
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setLs((prev) => {
      const next = { ...prev, settings: { ...prev.settings, ...patch } };
      try { saveLS(next); } catch { /* 保持本次工作階段可用 */ }
      return next;
    });
  }, []);
  const addPerson = useCallback((name: string, birthDate: string, birthTime: string | null, sex: "male" | "female"): Person => {
    const person: Person = { id: uuid(), name, birthDate, birthTime, sex, createdAt: new Date().toISOString() };
    persist({ ...ls, persons: [...ls.persons, person], settings: { ...ls.settings, currentPersonId: person.id } });
    return person;
  }, [ls, persist]);
  const editPerson = useCallback((id: string, name: string, birthDate: string, birthTime: string | null, sex: "male" | "female") => {
    persist({ ...ls, persons: ls.persons.map((p) => p.id === id ? { ...p, name, birthDate, birthTime, sex } : p) });
    showToast("人物已更新");
  }, [ls, persist, showToast]);
  const removePerson = useCallback((id: string) => {
    persist({ ...ls, persons: ls.persons.filter((p) => p.id !== id), settings: { ...ls.settings, currentPersonId: ls.settings.currentPersonId === id ? null : ls.settings.currentPersonId } });
  }, [ls, persist]);
  const selectPerson = useCallback((id: string) => updateSettings({ currentPersonId: id }), [updateSettings]);
  const currentPerson = ls.persons.find((p) => p.id === ls.settings.currentPersonId) ?? ls.persons[0] ?? null;

  const instantMs = now + ls.settings.timeOffsetMin * 60_000;
  const chart: Chart | null = useMemo(() => {
    const result = computeHourChart({
      instantMs, timezone: ls.settings.timezone, basis: ls.settings.basis,
      longitude: ls.settings.longitude ?? undefined, profileId: HOUR_PROFILE_ID,
    });
    return result.status === "ok" ? result.chart : null;
  }, [instantMs, ls.settings.timezone, ls.settings.basis, ls.settings.longitude]);
  const analysis = useMemo(() => chart ? analyzeChart(chart, ls.settings.event) : null, [chart, ls.settings.event]);

  const refreshRecords = useCallback(async () => {
    try { setRecords(await listRecords()); } catch { setRecords([]); }
  }, []);
  useEffect(() => { void refreshRecords(); }, [refreshRecords]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const urls: Record<string, string> = {};
      const created: string[] = [];
      for (const r of records.slice(0, 30)) {
        for (const id of [r.photoId, r.arPhotoId]) {
          if (!id) continue;
          const ph = await getPhoto(id).catch(() => undefined);
          if (ph) { const u = URL.createObjectURL(ph.blob); urls[id] = u; created.push(u); }
        }
      }
      if (cancelled) { created.forEach((u) => URL.revokeObjectURL(u)); return; }
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = created;
      setPhotoUrls(urls);
    })();
    return () => { cancelled = true; };
  }, [records]);
  useEffect(() => () => { urlsRef.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const deleteRecord = useCallback(async (id: string) => {
    const rec = records.find((r) => r.id === id);
    if (rec) await deleteRecordWithPhotos(rec);
    await refreshRecords();
    showToast("紀錄已刪除");
  }, [records, refreshRecords, showToast]);

  const requestSensor = useCallback(async () => {
    const res = await requestOrientationPermission();
    const caps = detectCapabilities();
    setSensorPermission(res === "granted" && !caps.hasDeviceOrientation ? "unsupported" : res);
  }, []);
  const enterAR = useCallback(async () => {
    localStorage.setItem("qimen-ar.entered", "1");
    setEntered(true);
    await requestSensor();
  }, [requestSensor]);
  const openSheet = useCallback((kind: SheetKind) => setModal(kind), []);
  const closeModal = useCallback(() => setModal(null), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setModal(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sheet = typeof modal === "string" ? modal : null;
  return <>
    {entered && chart && analysis ? <ARScreen
      person={currentPerson} chart={chart} analysis={analysis} settings={ls.settings}
      updateSettings={updateSettings} openSheet={openSheet} appSheetOpen={modal !== null}
      initialSensorPermission={sensorPermission} requestSensor={requestSensor}
      showToast={showToast} onCaptureSaved={refreshRecords}
    /> : <Onboarding onFinish={() => void enterAR()} chart={chart} />}
    <PersonSheet open={sheet === "persons"} onClose={closeModal} ls={ls} selectPerson={selectPerson} removePerson={removePerson} addPerson={addPerson} editPerson={editPerson} />
    {chart && analysis && <AnalysisSheet open={sheet === "analysis"} onClose={closeModal} chart={chart} analysis={analysis} person={currentPerson} settings={ls.settings} updateSettings={updateSettings} />}
    <RecordsSheet open={sheet === "records"} onClose={closeModal} records={records} photoUrls={photoUrls} onOpenPhoto={(photoId) => setModal({ kind: "photo", photoId })} onDelete={(id) => void deleteRecord(id)} showToast={showToast} />
    <SettingsSheet open={sheet === "settings"} onClose={closeModal} settings={ls.settings} updateSettings={updateSettings} openSheet={openSheet} showToast={showToast} />
    {sheet === "manual" && chart && analysis && <ManualCompass chart={chart} analysis={analysis} settings={ls.settings} updateSettings={updateSettings} onClose={closeModal} showToast={showToast} />}
    {typeof modal === "object" && modal?.kind === "photo" && <PhotoDetailModal open={modal.photoId} records={records} onClose={closeModal} onDelete={(id) => void deleteRecord(id)} showToast={showToast} />}
    {toast && <div className="toast" role="status">{toast}</div>}
  </>;
}
