import { zipSync, type Zippable } from "fflate";
import { SCHEMA_VERSION, loadLS, listPhotos, listRecords, type PhotoRecordMeta } from "../storage/storage";
import { APP_VERSION } from "../app/version";

export interface ExportResult { filename: string; blob: Blob; isZip: boolean; }
export async function listRecordsSafe(): Promise<PhotoRecordMeta[]> { try { return await listRecords(); } catch { return []; } }
export function buildExportJSON(records: PhotoRecordMeta[]): Blob {
  const ls = loadLS();
  return new Blob([JSON.stringify({ formatVersion: 1, schemaVersion: SCHEMA_VERSION, appVersion: APP_VERSION, app: "qimen-ar", engine: "hour-zhuan-chaibu-v1@1.0.0", exportedAt: new Date().toISOString(), persons: ls.persons, records, settings: ls.settings }, null, 2)], { type: "application/json" });
}
export async function exportZip(): Promise<ExportResult> {
  const [records, photos] = await Promise.all([listRecords(), listPhotos()]);
  const files: Zippable = { "qimen-ar-data.json": new Uint8Array(await buildExportJSON(records).arrayBuffer()) };
  const photoMap = new Map(photos.map((p) => [p.id, p]));
  for (const r of records) for (const [pid, kind] of [[r.photoId, "raw"], [r.arPhotoId, "ar"]] as Array<[string, "raw" | "ar"]>) {
    const ph = photoMap.get(pid);
    if (ph) files[`photos/${kind}/${pid}.jpg`] = new Uint8Array(await ph.blob.arrayBuffer());
  }
  const ymd = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return { filename: `qimen-ar-export-${ymd}.zip`, blob: new Blob([zipSync(files, { level: 0 }) as unknown as BlobPart], { type: "application/zip" }), isZip: true };
}
export async function exportSinglePhotoJpeg(photoId: string): Promise<ExportResult | null> {
  const ph = (await listPhotos()).find((p) => p.id === photoId);
  return ph ? { filename: `${photoId}-${ph.kind}.jpg`, blob: ph.blob, isZip: false } : null;
}
export async function shareOrDownload(filename: string, blob: Blob): Promise<"shared" | "downloaded"> {
  const nav = navigator as Navigator & { canShare?: (d: { files?: File[] }) => boolean };
  const file = new File([blob], filename, { type: blob.type });
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: filename }); return "shared"; }
    catch (e) { if ((e as DOMException).name === "AbortError") return "shared"; }
  }
  return downloadBlob(filename, blob);
}
export function downloadBlob(filename: string, blob: Blob): "downloaded" {
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000); return "downloaded";
}
