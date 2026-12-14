import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildExportJSON } from "./exporter";
import type { PhotoRecordMeta } from "../storage/storage";

const record: PhotoRecordMeta = { id: "rec-1", personId: null, title: "西北・開門", note: "", capturedAt: "2026-11-26T12:34:56.000Z", azimuthRaw: 315, azimuthDisplay: 315, source: "sensor", northReference: "magnetic", palace: "乾六", star: "開門", quality: "valid", nearBoundary: false, photoId: "raw-1", arPhotoId: "ar-1", stickerCount: 0, detectionState: "heading-ref", schemaVersion: 1, chart: { instant: "2026-11-26T12:34:56.000Z", hash: "1234abcd", profile: "hour-zhuan-chaibu-v1@1.0.0", dun: "yin", ju: 5, term: "小雪", pillars: { year: "丙午", month: "己亥", day: "甲辰", hour: "庚午" }, event: "general" } };
beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined }));
describe("奇門匯出格式", () => { it("含排盤方法、紀錄及盤局快照", async () => { const data = JSON.parse(await buildExportJSON([record]).text()); expect(data.app).toBe("qimen-ar"); expect(data.engine).toBe("hour-zhuan-chaibu-v1@1.0.0"); expect(data.records[0].photoId).toBe("raw-1"); expect(data.records[0].chart.hash).toBe("1234abcd"); }); });
