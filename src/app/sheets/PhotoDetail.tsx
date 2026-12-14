/** 照片詳情：原始／奇門 AR 切換，附排盤快照摘要。 */
import { useEffect, useState } from "react";
import { exportSinglePhotoJpeg, shareOrDownload } from "../../export/exporter";
import { getPhoto, type PhotoRecordMeta } from "../../storage/storage";
import { CenterModal } from "../ui";

export function PhotoDetailModal({ open, records, onClose, onDelete, showToast }: { open: string | null; records: PhotoRecordMeta[]; onClose: () => void; onDelete: (id: string) => void; showToast: (msg: string) => void; }) {
  const record = open ? records.find((r) => r.photoId === open || r.arPhotoId === open) ?? null : null;
  const [tab, setTab] = useState<"raw" | "ar">("ar");
  const [urls, setUrls] = useState<{ raw: string | null; ar: string | null }>({ raw: null, ar: null });
  useEffect(() => {
    if (!record) return;
    let cancelled = false; const created: string[] = [];
    void (async () => {
      const [raw, ar] = await Promise.all([getPhoto(record.photoId), getPhoto(record.arPhotoId)]);
      const next = { raw: raw ? URL.createObjectURL(raw.blob) : null, ar: ar ? URL.createObjectURL(ar.blob) : null };
      if (next.raw) created.push(next.raw); if (next.ar) created.push(next.ar);
      if (!cancelled) setUrls(next);
    })();
    return () => { cancelled = true; created.forEach((u) => URL.revokeObjectURL(u)); };
  }, [record]);
  const rows: Array<[string, string]> = record ? [["方位", `${record.azimuthDisplay ?? "—"}° ${record.palace}`], ["宮位", record.star], ["盤局", `${record.chart.term}・${record.chart.dun === "yang" ? "陽" : "陰"}遁${record.chart.ju}局`], ["四柱", Object.values(record.chart.pillars).join("　")], ["排盤時間", new Date(record.chart.instant).toLocaleString()], ["方法", record.chart.profile], ["盤局雜湊", record.chart.hash]] : [];
  return <CenterModal open={!!record} onClose={onClose} title={record?.title ?? "照片詳情"} wide><div className="detail-tabs"><button className={tab === "raw" ? "on" : ""} onClick={() => setTab("raw")}>原始實景</button><button className={tab === "ar" ? "on" : ""} onClick={() => setTab("ar")}>奇門 AR</button></div><div className="detail-photo-wrap">{urls[tab] ? <img className="detail-photo" src={urls[tab]!} alt={tab === "raw" ? "原始實景" : "奇門 AR 合成照"} /> : <p className="hint">照片讀取中</p>}</div><dl className="detail-info">{rows.map(([k, v]) => <div className="detail-info-row" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><div className="btn-row"><button className="btn" onClick={async () => { const res = await exportSinglePhotoJpeg(tab === "raw" ? record!.photoId : record!.arPhotoId); if (res) await shareOrDownload(res.filename, res.blob); showToast("照片已匯出"); }}>分享這張</button><button className="btn danger" onClick={() => { if (record) onDelete(record.id); onClose(); }}>刪除這筆</button></div></CenterModal>;
}
