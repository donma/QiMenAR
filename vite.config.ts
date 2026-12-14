import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/QiMenAR/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      manifest: {
        name: "奇門遁甲 AR・時空羅盤",
        short_name: "奇門 AR",
        description: "置身奇門遁甲發光羅盤，以實景探索八宮方位。資料只留在裝置。",
        lang: "zh-Hant",
        display: "standalone",
        orientation: "any",
        theme_color: "#050914",
        background_color: "#050914",
        start_url: "/QiMenAR/",
        scope: "/QiMenAR/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallback: "/QiMenAR/index.html",
        runtimeCaching: [],
      },
    }),
  ],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    css: { include: [/\.css\?raw$/] },
  },
  server: { watch: { ignored: ["**/scripts/.cache/**"] } },
});
