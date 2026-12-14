/** 第一次進入直接呈現可操作的奇門 AR；不需建立人物才能起盤。 */
import { useState } from "react";
import { APP_VERSION } from "./version";
import type { Chart } from "../domain/qimen/types";

export function Onboarding({ onFinish, chart }: { onFinish: () => void; chart: Chart | null }) {
  const [accepted, setAccepted] = useState(false);
  return (
    <div className="onboarding">
      <div className="welcome-orbit" aria-hidden="true"><i /><i /><i /><b>奇門</b></div>
      <div className="onboarding-brand">
        <span className="eyebrow">QIMEN · SPATIAL COMPASS</span>
        <h1>奇門<span>遁甲</span></h1>
        <p>置身時空之中，讓方位顯影。</p>
        <span className="onboarding-version">v{APP_VERSION} · 時家轉盤拆補 · 本機離線</span>
      </div>
      <div className="glass onboarding-card">
        <div className="welcome-chart"><span>{chart?.term ?? "此刻"}</span><b>{chart ? `${chart.dun === "yang" ? "陽" : "陰"}遁 ${chart.ju} 局` : "正在起盤"}</b><small>{chart ? `${chart.pillars.year} · ${chart.pillars.month} · ${chart.pillars.day} · ${chart.pillars.hour}` : ""}</small></div>
        {!accepted ? <>
          <h2>你，就是羅盤的中心</h2>
          <p>轉動手機，腳下的八宮、八門與九星會隨真實方位展開。點擊發光扇區，閱讀當下的宮位象意。</p>
          <button className="btn primary wide enter-btn" onClick={() => setAccepted(true)}>開啟時空羅盤 <span>↗</span></button>
        </> : <>
          <h2>允許實景與方向感測</h2>
          <p>相機只作為裝置上的實景背景；影像、出生資料與紀錄都不會上傳。桌機可用拖曳方式預覽羅盤。</p>
          <button className="btn primary wide enter-btn" onClick={onFinish}>進入奇門 AR <span>↗</span></button>
        </>}
      </div>
      <p className="onboarding-foot">傳統文化參考 · 不作科學預測或結果承諾</p>
    </div>
  );
}
