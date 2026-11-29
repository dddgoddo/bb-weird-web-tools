# 怪怪網頁工具箱（weird-web-tools）

純靜態網站，無建置步驟、無後端、無 API key。上架到 GitHub Pages（見 `上架教學.md`）。
使用者偏好：介面與回覆一律**繁體中文**；目標是快速量產有趣的小工具，省 token。

## 結構
- `index.html` — 首頁：卡片格線 + 分類篩選 + 每張卡片一個 canvas 動畫預覽（`draw.<名稱>(g, w, h, t)`，在 `const draw = {...}` 物件裡；卡片在 `<div class="grid">` 裡）
- `<工具名>/index.html` — 每個工具一個資料夾、一個單檔 HTML（CSS/JS 內嵌）
- `shared/media.js` — 全域 `Media`：`sample()` 範例圖、`bind({fileInput, dropTarget, camButton, onSource})` 上傳／拖放／貼上／攝影機、`download(canvas, name)`、`saveBlob(blob, name)`、`recorder(canvas, button, name)` 錄 WebM、`grab(src, canvas, maxSide)`、`hex()`
- `_template/index.html` — 2D 工具樣板；`_template/three.html` — Three.js 樣板
- `README.md` — 工具清單表格（新增工具要加一列）

## 新增工具的步驟
1. 複製 `_template/index.html`（或 `three.html`）到 `<新名稱>/index.html`，改 title、emoji favicon、h1、配色
2. 只改 `// ===== 核心 =====` 區塊與控制項
3. 首頁 `index.html`：在 `<div class="grid">` 加一張卡片，並在 `draw` 物件加同名動畫函式
   ```html
   <a class="card" data-cat="gen" href="新名稱/"><canvas data-demo="新名稱"></canvas>
     <div class="txt"><div><h2>中文名</h2><p>一句話說明</p></div><span class="go">↗</span></div></a>
   ```
   分類 `data-cat`（可多個，空白分隔）：`3d` 3D、`student` 設計系必備、`photo` 照片影片、`draw` 畫畫、`design` 設計素材、`toy` 互動玩具、`game` 小遊戲、`gen` 沒用生成器
4. `README.md` 表格加一列；首頁 `index.html` 的 description、og:description 和 `.lede` 裡寫著工具數量（目前「三十八」），也要更新。以實際卡片與工具頁數量核對，不要只遞增舊數字。
5. 驗證：只檢查 console 無錯誤，除非使用者要求，否則不截圖

## 慣例
- 字體：`"PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`
- 每頁右上角 `<a href="../">← 所有工具</a>`
- 路徑一律相對路徑（GitHub Pages 子路徑才能用）
- Three.js 固定 0.160.0，用 importmap 從 jsDelivr 載入（見 `_template/three.html`）
- `ferrofluid/`、`pocketgalaxy/`、`softposter/`、`portalride/`、`voxelmirror/`、`timesculpture/` 共用 `shared/immersive.css` 與 `shared/immersive.js`，核心各在自己的 `app.js`。鏡頭頁的啟停、權限錯誤與離開分頁清理由 `cameraSource` 處理。
- `formlab/` 是獨立的自由創作工具：`app.js` 管理繪製、節點編輯、物件變換、歷史與匯出，`geometry.js` 由可儲存的路徑資料產生幾何，介面在 `style.css`。使用者偏好可自由創作、產生不同成果的工具；先做深創作操作，不要沿用大型英文標語加滑桿的版型量產。
- 隨機用 `Math.random()`；需要可重現（例如用名字產生）用簡單 hash 當種子
- 匯出：PNG 用 `Media.download`，影片用 `Media.recorder`
- 分享狀態可用 URL hash（參考 `tone/`、`palette3d/`）
- 不要放任何金鑰、追蹤碼、外部 API 呼叫（唯一例外：`shared/stats.js` 的 GoatCounter 瀏覽統計，使用者要求加的；新頁面要保留 `</body>` 前的那行引用）
- `head/` 的模型署名（Lee Perry-Smith, CC BY 3.0）必須保留

## 本地預覽
```powershell
python -m http.server 8787
```
開 http://localhost:8787/
