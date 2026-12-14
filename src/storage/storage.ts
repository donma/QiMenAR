/** 本機儲存：設定、年命人物與拍照紀錄。使用奇門專用儲存命名空間，不沿用舊版資料。 */
import type { EventKind } from "../domain/analysis/eventProfiles";
import type { TimeBasis } from "../domain/qimen/types";

export const SCHEMA_VERSION = 1;
export const LS_KEY = "qimen-ar.v1";
export const IDB_NAME = "qimen-ar-v1";
export const IDB_VERSION = 1;

export interface Person {
  id: string;
  name: string;
  birthDate: string;
  birthTime: string | null;
  sex: "male" | "female";
  createdAt: string;
}

export type DetectionState = "confirmed-home" | "heading-ref" | "pending" | "none";

export interface RecordChart {
  instant: string;
  hash: string;
  profile: string;
  dun: "yang" | "yin";
  ju: number;
  term: string;
  pillars: { year: string; month: string; day: string; hour: string };
  event: EventKind;
}

export interface PhotoRecordMeta {
  id: string;
  personId: string | null;
  title: string;
  note: string;
  capturedAt: string;
  azimuthRaw: number | null;
  azimuthDisplay: number | null;
  source: "sensor" | "manual" | "none";
  northReference: "magnetic" | "true";
  palace: string;
  star: string;
  quality: "valid" | "uncertain" | "unavailable";
  nearBoundary: boolean;
  photoId: string;
  arPhotoId: string;
  stickerCount: number;
  detectionState: DetectionState;
  chart: RecordChart;
  schemaVersion: number;
}

export interface AppSettings {
  northReference: "magnetic" | "true";
  declinationDeg: number;
  manualOffsetDeg: number;
  currentPersonId: string | null;
  fovLongDeg: number;
  autoDownload: boolean;
  event: EventKind;
  timeOffsetMin: number;
  timezone: string;
  basis: TimeBasis;
  longitude: number | null;
}

export interface LSData { schemaVersion: number; persons: Person[]; settings: AppSettings; }

export function defaultSettings(): AppSettings {
  return {
    northReference: "magnetic", declinationDeg: 0, manualOffsetDeg: 0,
    currentPersonId: null, fovLongDeg: 66, autoDownload: false,
    event: "general", timeOffsetMin: 0,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Taipei",
    basis: "civil", longitude: null,
  };
}
export function defaultLS(): LSData { return { schemaVersion: SCHEMA_VERSION, persons: [], settings: defaultSettings() }; }
export function loadLS(): LSData {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultLS();
    const parsed = JSON.parse(raw) as Partial<LSData>;
    return { schemaVersion: SCHEMA_VERSION, persons: Array.isArray(parsed.persons) ? parsed.persons : [], settings: { ...defaultSettings(), ...parsed.settings } };
  } catch { return defaultLS(); }
}
export function saveLS(data: LSData): void { localStorage.setItem(LS_KEY, JSON.stringify(data)); }

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos", { keyPath: "id" });
      if (!db.objectStoreNames.contains("records")) db.createObjectStore("records", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => db.close();
  });
}
export type PhotoKind = "raw" | "ar";
export async function putPhoto(id: string, blob: Blob, mimeType: string, kind: PhotoKind): Promise<void> {
  await tx("photos", "readwrite", (s) => s.put({ id, blob, mimeType, kind, createdAt: new Date().toISOString() }));
}
export async function getPhoto(id: string): Promise<{ id: string; blob: Blob; mimeType: string; kind: PhotoKind } | undefined> {
  return tx("photos", "readonly", (s) => s.get(id) as IDBRequest<{ id: string; blob: Blob; mimeType: string; kind: PhotoKind } | undefined>);
}
export async function listPhotos(): Promise<Array<{ id: string; blob: Blob; mimeType: string; kind: PhotoKind; createdAt: string }>> {
  return tx("photos", "readonly", (s) => s.getAll() as IDBRequest<Array<{ id: string; blob: Blob; mimeType: string; kind: PhotoKind; createdAt: string }>>);
}
export async function deletePhoto(id: string): Promise<void> { await tx("photos", "readwrite", (s) => s.delete(id)); }
export async function putRecord(r: PhotoRecordMeta): Promise<void> { await tx("records", "readwrite", (s) => s.put(r)); }
export async function listRecords(): Promise<PhotoRecordMeta[]> {
  const all = await tx("records", "readonly", (s) => s.getAll() as IDBRequest<PhotoRecordMeta[]>);
  return all.sort((a, b) => (a.capturedAt < b.capturedAt ? 1 : -1));
}
export async function deleteRecordWithPhotos(rec: PhotoRecordMeta): Promise<void> {
  for (const id of new Set([rec.photoId, rec.arPhotoId])) await deletePhoto(id);
  await tx("records", "readwrite", (s) => s.delete(rec.id));
}
export function estimateStorage(): Promise<{ usage: number; quota: number } | null> {
  return navigator.storage?.estimate ? navigator.storage.estimate().then((e) => ({ usage: e.usage ?? 0, quota: e.quota ?? 0 })) : Promise.resolve(null);
}
export function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
