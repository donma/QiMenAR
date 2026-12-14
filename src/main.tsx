import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import "./styles/base.css";
import "./styles/ar.css";
import "./styles/sheets.css";

// 清除參考專案舊版曾使用的 AI 模型快取；奇門 AR 不進行物件辨識
if ("caches" in window) {
  void caches.delete("bazigfunar-models-v1");
}

// 註冊 PWA Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    import("./pwa/registerSW").then(({ registerSWWithUpdatePrompt }) => registerSWWithUpdatePrompt());
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
