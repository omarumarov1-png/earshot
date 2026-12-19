import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  plugins: [react(), VitePWA({
    registerType: "autoUpdate",
    manifest: { name: "Earshot — аудирование A2–B2", short_name: "Earshot", start_url: "./", display: "standalone", background_color: "#070d1a", theme_color: "#070d1a",
      icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }] },
    workbox: {
      globPatterns: ["**/*.{js,css,html,svg,webp}", "data/*.json"], maximumFileSizeToCacheInBytes: 6000000,
      runtimeCaching: [{ urlPattern: /\/audio\/.*\.mp3$/, handler: "CacheFirst",
        options: { cacheName: "audio-v1", rangeRequests: true, cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 600 } } }],
    },
  })],
});
