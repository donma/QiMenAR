/** 拍照紀錄：原始與 AR 合成雙照片，附當下奇門盤摘要。 */
import { buildExportJSON, exportZip, exportSinglePhotoJpeg, shareOrDownload } from "../../export/exporter";
import type { PhotoRecordMeta } from "../../storage/storage";
import { BottomSheet } from "../ui";

export function RecordsSheet(p: { open: boolean; onClose: () => void; records: PhotoRecordMeta[]; photoUrls: Record<string, string>; onOpenPhoto: (photoId: string) => void; onDelete: (id: string) => void; showToast: (msg: string) => void; }) {
  return <BottomSheet open={p.open} onClose={p.onClose} title="時空留影" subtitle={`${p.records.length} 筆紀錄・照片與排盤資訊只存本機`}>
    <div className="btn-row"><button className="btn" onClick={async () => { await shareOrDownload("qimen-ar-data.json", buildExportJSON(p.records)); p.showToast("JSON 已匯出"); }}>匯出 JSON</button><button className="btn primary" onClick={async () => { try { const res = await exportZip(); await shareOrDownload(res.filename, res.blob); p.showToast("ZIP 已匯出"); } catch (e) { p.showToast((e as Error).message); } }}>匯出 ZIP</button></div>
    {p.records.map((r) => <div className="list-card record-card" key={r.id}><button className="record-open" onClick={() => p.onOpenPhoto(r.photoId)}><div className="thumb-pair">{p.photoUrls[r.photoId] && <img className="thumb" src={p.photoUrls[r.photoId]} alt="原始實景" />}{p.photoUrls[r.arPhotoId] && <img className="thumb thumb-ar" src={p.photoUrls[r.arPhotoId]} alt="奇門 AR" />}</div><div className="list-main"><div className="list-title">{r.title}</div><div className="list-sub">{new Date(r.capturedAt).toLocaleString()}<br />{r.chart.term} · {r.chart.dun === "yang" ? "陽" : "陰"}遁{r.chart.ju}局 · {r.chart.pillars.hour}時</div><div className="list-tags"><span className="mini-tag">原始＋AR</span><span className="mini-tag">{r.star}</span></div></div></button><div className="list-actions"><button className="btn mini-btn" onClick={async () => { const res = await exportSinglePhotoJpeg(r.arPhotoId || r.photoId); if (res) await shareOrDownload(res.filename, res.blob); }}>分享</button><button className="btn mini-btn danger" onClick={() => p.onDelete(r.id)}>刪除</button></div></div>)}
    {p.records.length === 0 && <div className="empty-state"><span>◉</span><b>讓此刻，留下座標</b><p>開啟實景後按下快門，這裡會保存原始影像與奇門盤合成照片。</p></div>}
  </BottomSheet>;
}
