import { describe, it, expect } from "vitest";
import { makeCaptureRecord, photoFileName } from "./record";
import type { RecordChart } from "../storage/storage";

const chart: RecordChart = { instant: "2026-11-26T12:34:56.000Z", hash: "1234abcd", profile: "hour-zhuan-chaibu-v1@1.0.0", dun: "yin", ju: 5, term: "小雪", pillars: { year: "丙午", month: "己亥", day: "甲辰", hour: "庚午" }, event: "general" };
const base = { id: "r1", rawId: "raw1", arId: "ar1", personId: null, now: new Date("2026-11-26T12:34:56.000Z"), title: "西北・開門", azimuthRaw: 315, azimuthDisplay: 315, source: "sensor" as const, northReference: "magnetic" as const, palace: "乾六", star: "開門", quality: "valid" as const, nearBoundary: false, stickerCount: 0, detectionState: "heading-ref" as const, chart };

describe("奇門雙照片紀錄", () => {
  it("同一筆保存雙照片及完整盤局摘要", () => { const r = makeCaptureRecord(base); expect(r.photoId).toBe("raw1"); expect(r.arPhotoId).toBe("ar1"); expect(r.chart.hash).toBe("1234abcd"); expect(r.chart.pillars.hour).toBe("庚午"); });
  it("版本化 schema 與時間格式", () => { const r = makeCaptureRecord(base); expect(r.schemaVersion).toBe(1); expect(r.capturedAt).toBe(base.now.toISOString()); });
  it("沒有方位時不假造零度", () => { const r = makeCaptureRecord({ ...base, azimuthDisplay: null, azimuthRaw: null, source: "none" }); expect(r.azimuthDisplay).toBeNull(); expect(r.source).toBe("none"); });
});
describe("照片檔名", () => { it("以奇門專案前綴產生可排序檔名", () => { const d = new Date(2026, 10, 27, 9, 5, 7); expect(photoFileName(d)).toBe("qimen-ar-20261127-090507.jpg"); expect(photoFileName(d, "raw")).toBe("qimen-ar-20261127-090507-raw.jpg"); }); });
