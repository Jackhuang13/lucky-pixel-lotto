# 幸運搖搖樂 · 威力彩與大樂透像素產生器 (`lucky-pixel-lotto`)

溫馨可愛的 2D 直式像素風威力彩／大樂透精華池搖獎機 PWA 網頁應用程式。完全於瀏覽器端離線運作，零後端相依、無追蹤腳本。

## 功能特色

- **雙模式搖獎機**：支援 **威力彩（6/38 + 1/8）** 與 **大樂透（6/49 + 特別號）**。
- **2D Canvas 像素動畫與晶片音效**：物理滾球、拉桿彈簧動畫、柴犬店員互動、純 Web Audio API 8-bit BGM／音效與手機震動回饋。
- **精華池拒絕採樣引擎**：可自訂總和區間、嚴格雙連號、奇偶比、大小比、強制同尾數與歷史熱號加權；採用 `crypto.getRandomValues` 無偏差亂數並內建無效區間提前攔截。
- **歷史分析與自訂匯入**：支援載入 N 期開獎資料、冷熱號與分佈統計，並可安全貼上匯入歷史獎號（含字數、行數與期別長度上限）。
- **號碼庫與自動對獎**：支援本機收藏、手動自選、卡片內二次確認刪除、N 期批次對獎與模擬即時開獎對獎。
- **行動端防雷與 PWA 離線安裝**：
  - React `LandscapeGuardOverlay` 結合螢幕方向 API、視窗尺寸與輸入焦點排除，避免軟鍵盤誤判並鎖定全不透明直式提示遮罩。
  - 所有互動元件熱區 `>= 44 × 44px`，嚴禁 `window.alert` / `window.confirm`。
  - 支援 `VitePWA` 自動更新、離線快取、Google Fonts runtime cache 與 iOS / Android 安裝引導。

## 本機開發

```bash
npm install
npm run dev
```

## 建置與驗證

```bash
# 檢查相依性是否零 ERESOLVE 衝突
npm install --package-lock-only --dry-run

# TypeScript 型別檢查
npm run lint

# 自動產出 PWA 圖示並建置（含 Workbox precache）
npm run build
```

## GitHub Pages 自動部署

推送至 `main` 分支後，`.github/workflows/deploy.yml` 會自動安裝相依性、生成 PWA 圖示、執行型別檢查與建置（於 GitHub Actions 下自動將 `base` 設為 `/lucky-pixel-lotto/`），並部署至 GitHub Pages。

## 授權

本專案採用 [MIT License](./LICENSE) 授權。
