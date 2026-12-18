# 首頁 3D 地圖「戰役路線動畫」交接報告（給 Codex Astra）

- 專案：`1949-guningtou`（Astro 5 + React 19 + Tailwind 4，GitHub Pages，base `/1949-guningtou`）
- 本機工作目錄：`D:\Hermes\Projects\1949`（git remote `https://github.com/clairesun6767/1949-guningtou.git`）
- 基準 commit：`5606a99`（branch `main`，working tree clean，Node v24.18.0）
- 撰寫範圍：**只含首頁的 3D 地圖與戰役路線／路線動畫**。地圖頁（`/[lang]/map`）、時間軸頁、人物、典藏、then-and-now、v2 region 沙盒、POI 編輯器**全部不納入**。
- 事實來源：本報告的每個檔名、行號、feature 數、phase 區間都是直接讀檔／跑 python 解析得出（非推測）。

---

## 1. 一句話結論

首頁 3D 地圖的路線動畫 = **`historical-battle-map-traces.geojson`（路線幾何，13 筆）＋ `historical-battle-phases.json`（6 個階段與 progress 區間）** 兩個資料檔，經 **`src/battle-replay/visualization/historicalTraces.ts`** 換算成 `{reveal, opacity}`，再由 **`src/components/map/three/ThreeHistoricalTraceLayer.ts`** 畫成「沿線漸現＋箭頭沿線移動」，播放時鐘由 **`TimelineEngine`**（`speed = playbackSpeed / 18000`）推動。

要動「動畫」＝改 `ThreeHistoricalTraceLayer.ts` 的呈現 或 `historicalTraces.ts` 的 progress 數學 或 `historical-battle-phases.json` 的區間；
要動「路線位置」＝改 `historical-battle-map-traces.geojson` 的 `geometry.coordinates`（WGS84 lon,lat）。

---

## 2. 首頁入口鏈（實際 import 鏈，逐層）

| 層 | 檔案 | 關鍵行 | 說明 |
|---|---|---|---|
| 1 | `src/pages/[lang]/index.astro` | L85 | `<HeroMap client:only="react" base="/1949-guningtou" lang={lang} />`（無 `rendererMode` → 走 `'three'`） |
| 2 | `src/components/hero/HeroMap.tsx` | 全檔 11 行 | 只是 `<HistoricalMapExperience base lang compact />` 的薄包裝 |
| 3 | `src/components/map/HistoricalMapExperience.tsx` | L3-6 import 資料、L217-224 raw 解析、L269 起狀態、L322-337 路線可見性與 progress、L483-509 播放控制、L511 起 JSX | 整個首頁 3D 地圖的控制器（890 行，`compact` 只影響樣式與鏡頭） |
| 4 | `src/components/map/three/ThreeHistoricalTerrainRenderer.tsx` | L7-13 props、L130-131 推 progress | React → ThreeScene 轉接層 |
| 5 | `src/components/map/three/ThreeScene.ts` | L350-352 `updateHistoricalTraceProgress`、L347-349 `updateHistoricalTraces`、L614 `tick`(requestAnimationFrame) | 場景與 rAF 迴圈 |
| 6 | `src/components/map/three/ThreeHistoricalTraceLayer.ts` | L271 起 class、L368 `updateProgress`、L374 `tick`、L392 `applyProgress` | **路線動畫的實作本體** |
| 7 | `src/components/map/three/ThreeBattleMovementLayer.ts` | L157 class、L170 `update`、L222 `tick` | 另一套「戰役行動箭頭／走廊」圖層（見 §7 注意：首頁預設不顯示） |
| 8 | `src/battle-replay/runtime/TimelineEngine.ts` + `src/battle-replay/runtime/BattlefieldEngine.ts` | `TimelineEngine.play/pause/seek/setSpeed`；`HistoricalMapExperience.tsx` L350-352 | 播放時鐘 |

未在首頁使用但同目錄存在：`src/components/map/cesium/*`（只有 DEV `?renderer=cesium` 才會被選；且 `CesiumHistoricalRenderer` 收不到 `historicalTraces`／progress props → **cesium 模式沒有路線動畫**）、`src/components/map/HistoricalRegionRenderer.tsx`（v2，只有 `rendererMode="v2"` 的 `BattleMap.tsx` 用）。

---

## 3. 資料檔（全部在 `data/battles/guningtou-1949/`）

| 檔案 | 大小 | 內容 | 是否直接餵動畫 |
|---|---|---|---|
| `historical-battle-map-traces.geojson` | 19.7 KB | 13 筆 trace：11 筆 production（6 條箭頭/路徑 line ＋ 2 條防線/戰線 line ＋ 1 個走廊 polygon ＋ 2 個戰鬥區 polygon）＋ 2 筆 `researchOnly`（`HBT-RESEARCH-BRANCH-01/02`） | ✅ 幾何＋時間語意 |
| `historical-battle-phases.json` | 4.1 KB | 6 個階段 `HMP-01…HMP-06`，各含 `startProgress/endProgress`、`traceIds`、`title`(zh-Hant/en)、`summary`、`sourceIds` | ✅ 動畫時間軸 |
| `historical-battle-map-registration.json` | 2.6 KB | 原圖 `public/map-data/historical-battle-map.jpg`（1000×641）、`registrationMethod: "schematic_only"`、`anchors: []`、3 個 `candidateAnchors`、transform 候選全部 `not_run` | ⚠️ 只在 DEV 工作台與資料契約用；**被 validation 鎖成 schematic_only** |
| `battle-movements.geojson` | 7.6 KB | 5 筆：`MOV-GUN-1025-PLA-LANDING-AXIS`(Line,3 點)、`MOV-GUN-1025-PLA-INLAND-CORRIDOR`(Polygon,8 點)、`MOV-GUN-1026-ROC-COUNTERATTACK-AXIS`(Line,4 點)、`MOV-GUN-1026-PLA-NORTH-RETREAT-CORRIDOR`(Polygon,7 點)、`MOV-R01-ANQI-BEISHAN-RESEARCH`(researchOnly) | ⚠️ 首頁**預設不顯示**（見 §7-1） |
| `routes.geojson` | 52 B | `features: []` — 已確認路線 0 筆，**刻意為空**（測試斷言） | ❌ |
| `locations.geojson` | 10.5 KB | 6 個 canonical 地點（`LOC-GUN-0001…0006`），當路線的 relatedLocations／標籤用 | 間接 |
| `manifest.json` | 1.8 KB | canonical package 檔案索引（`validate:battle-data` 讀它） | — |
| `route-audit.json` | 6.9 KB | 路線審計紀錄（唯讀參考） | — |

### 3.1 `historical-battle-map-traces.geojson` 結構（實際欄位）

```
metadata: { schemaVersion "0.8.0", battleId "BAT-GUN-1949", coordinateSystem "EPSG:4326",
            sourceMapId "IMG-HIST-GUN-ROUTE-001", sourceImage "/map-data/historical-battle-map.jpg",
            sourceTraceMethod "historical_map_trace", registrationMethod "schematic_only",
            registrationStatus "schematic_pending", reviewStatus "reviewed_with_human_confirmation_pending",
            disclaimer {zh-Hant,en}, note }
features[13]: { type:"Feature", id, properties:{ id, battleDate, timeRange{start,end,precision},
   side: pla|roc|neutral|unknown, featureType, sourceMapId, sourceImage, sourceTraceMethod,
   registrationMethod, confidence: probable|approximate|interpretive, reviewStatus: reviewed|needs_human_confirmation|rejected,
   visibility: production|research, researchOnly: bool, relatedLocations[], relatedUnits[],
   sourceIds[], notes, label{zh-Hant,en}, sourceGraphic{imageWidth,imageHeight,points[[px,py]…]} },
   geometry:{ type:"LineString"|"Polygon", coordinates:[[lon,lat],…] } }
```

各筆 id／型別／點數（實測）：

| id | side | featureType | geometry | 點數 |
|---|---|---|---|---|
| `HBT-PLA-ARROW-01` | pla | historical_attack_arrow | LineString | 4 |
| `HBT-PLA-ARROW-02` | pla | historical_movement_path | LineString | 4 |
| `HBT-PLA-ARROW-03` | pla | historical_attack_arrow | LineString | 4 |
| `HBT-PLA-CORRIDOR-01` | pla | historical_movement_corridor | Polygon | 8 |
| `HBT-ROC-ARROW-01` | roc | historical_attack_arrow | LineString | 4 |
| `HBT-ROC-ARROW-02` | roc | historical_movement_path | LineString | 4 |
| `HBT-ROC-ARROW-03` | roc | historical_movement_path | LineString | 4 |
| `HBT-ROC-FRONT-01` | roc | battle_front | LineString | 5 |
| `HBT-ROC-FRONT-02` | roc | defensive_line | LineString | 4 |
| `HBT-BATTLE-AREA-01` | neutral | battle_area | Polygon | 6 |
| `HBT-BATTLE-AREA-02` | neutral | battle_area | Polygon | 6 |
| `HBT-RESEARCH-BRANCH-01` | unknown | historical_movement_path | LineString | 4 (researchOnly) |
| `HBT-RESEARCH-BRANCH-02` | unknown | historical_movement_corridor | Polygon | 7 (researchOnly) |

每筆都有 `sourceGraphic.points`（在原圖 1000×641 上的像素座標），與 `geometry.coordinates` 一一對應同長度 —— 改路線時兩邊要一起改。

### 3.2 `historical-battle-phases.json`（動畫時間軸，實測值）

| 階段 | date | startProgress → endProgress | traceIds |
|---|---|---|---|
| `HMP-01` 登陸 | 1949-10-25 | 0.00 → 0.16 | HBT-PLA-ARROW-01, HBT-ROC-FRONT-01 |
| `HMP-02` 向內陸展開 | 1949-10-25 | 0.16 → 0.34 | HBT-PLA-ARROW-01, HBT-PLA-ARROW-02, HBT-PLA-CORRIDOR-01, HBT-ROC-FRONT-01 |
| `HMP-03` 反擊 | 1949-10-26 | 0.34 → 0.52 | HBT-ROC-ARROW-01, HBT-ROC-ARROW-02, HBT-PLA-ARROW-02, HBT-BATTLE-AREA-01 |
| `HMP-04` 包圍與戰線收縮 | 1949-10-26 | 0.52 → 0.70 | HBT-PLA-ARROW-03, HBT-ROC-FRONT-02, HBT-BATTLE-AREA-01, HBT-BATTLE-AREA-02 |
| `HMP-05` 北端收縮 | 1949-10-26 | 0.70 → 0.84 | HBT-PLA-ARROW-03, HBT-ROC-ARROW-03, HBT-ROC-FRONT-02 |
| `HMP-06` 最後戰鬥 | 1949-10-27 | 0.84 → 1.00 | **`[]`（刻意空白，測試斷言）** |

---

## 4. 動畫數學（`src/battle-replay/visualization/historicalTraces.ts`）

- `phaseAtProgress(phases, p)` — L199：回傳 p 落在哪個階段（最後階段吃 1.0）。
- `traceProgressAtProgress(traceId, phases, p)` — L205-213：
  - 用 **`phases.find(...)` 取「第一個」包含該 traceId 的階段**（重點：一條線在多階段出現，只會在**第一次**出現的階段內被畫完，之後維持 reveal=1）。
  - `p >= phase.endProgress → 1`；`p < phase.startProgress → 0`；其間線性 `(p - start) / (end - start)`。
- `traceVisualProgressAtProgress(feature, phases, p)` — L220-242：
  - 非 front／defensive_line（箭頭、路徑、走廊、戰鬥區）：`reveal = 線性 progress`，`opacity = reveal`（邊畫邊亮）。
  - `battle_front` / `defensive_line`：`reveal` 只有 0 或 1；`opacity` 用 smootherstep 淡入淡出，fade 長度 `min(0.045, max(0.018, phase長度 * 0.25))`（L231），並可橫跨多個階段（L228-240）。
- 消費端（`HistoricalMapExperience.tsx`）：
  - L322-330 `activeHistoricalTraces`：`enabledLayers` 有 `historical-battle-traces`、`reviewStatus === 'reviewed'`、非 researchOnly（或 researchMode 開）、且（進播放模式 **或** `historicalTraceMatchesDate(feature, activeStep.date)`）。
  - L331-337 `historicalTraceProgress`：**播放模式**（`playbackModeActive || playbackPlaying || playbackProgress > 0`）才用 `traceVisualProgressAtProgress`；否則固定 `{reveal:1, opacity:1}`（靜態全顯示）。
  - L350-352：`battlefieldEngine.setSpeed(playbackSpeed / 18000)` — **1× 等於 18000 秒跑完 0→1（5 小時）**，0.5× = 10 小時、2× = 2.5 小時。這是目前實際值（是否要改屬 Codex Astra 的決策，見 §9-C）。
- 日期切換（`setTimelineDate` L491-503）走的是 `GUNINGTOU_TIMELINE_STEPS`（`src/battle-replay/visualization/engine.ts` L118-149，三步：`1949-10-25 / 10-26 / 10-27`），以 `activeStep.date` 過濾 `historicalTraceMatchesDate`（L155-160，用 `timeRange` 的日界比較），此時 trace 靜態全顯。

---

## 5. 渲染實作（`src/components/map/three/ThreeHistoricalTraceLayer.ts`）

| 函式／方法 | 行 | 作用 |
|---|---|---|
| `buildWideLine` | L91 | 用 Line2/LineMaterial 做寬線條帶（每段一個 instance） |
| `createRevealMaterial` / `revealValues` | L113 / L132 | reveal by `progressUniform`（Shader 內插） |
| `buildPolygon` | L152 | 戰鬥區／走廊面（`progressive` 控制邊界是否逐段畫） |
| `createArrowHead` / `updateArrowHead` | L235 / L246 | 箭頭網格，**沿線依 reveal 插值位置**（就是「箭頭跑動」） |
| `update(features, labelsEnabled)` | L288 | 重建全部物件（dispose 舊的），每個 entry 記錄 `segments / materials`，初始 progress `{reveal:1,opacity:1}` |
| `updateProgress(map)` | L368 | 把 React 端的 `{reveal,opacity}` 套到 entry |
| `tick(localMix, cameraDistance)` | L374 | 每幀由 `ThreeScene.tick` 呼叫：`group.visible = localMix > .02`；標籤在 `cameraDistance < 20` 才顯示 |
| `applyProgress(entry, p)` | L392 | line：`geometry.instanceCount = ceil(reveal * segmentCount)`（漸現）；polygon 邊界：`setDrawRange`；箭頭：`updateArrowHead`；材質 opacity 乘上 `opacity` |
| `resize / dispose` | L411 / L420 | — |

- 線寬：`mobile ? 3.8 : 3.2`，外加 halo `+2.2`（L310-311）；海拔抬升 `offset = 0.035`（L41）。
- 顏色 `sideColor`（L62）：pla 紅、roc 藍、neutral 灰系（實際色碼在該函式）。
- 標籤：`VISITOR_TRACE_LABELS`（`historicalTraces.ts` L167-181）給訪客語意標籤；`properties.label` 是來源圖原始標籤（`historicalTraceSourceLabel` L162）。
- `ThreeBattleMovementLayer.ts`（走廊／箭頭另一套）：`taperedRibbon` L58、`arrowHead` L88、`corridor` L112；**`tick(now, localMix, cameraDistance)` 沒有 progress 參數 → 不隨播放進度動**，只有材質動態；抬升 `offset = 0.012`。
- 地形垂貼：由 `ThreeTerrainController.ts` 的 TerrainAsset 取高程；地形資產在 `public/terrain/guningtou-local.json`（由 `scripts/build-three-terrain-assets.mjs` 產生，本次不動）。

---

## 6. 可見性與預設值（影響「首頁開起來看到什麼」）

- `DEFAULT_VISITOR_LAYERS`（`engine.ts` L13-30）**預設就含 `historical-battle-traces`** → 首頁一進來、鏡頭進入古寧頭後，路線就會出現。
- `researchMode` 預設 `false`（`BattlefieldState.ts` L14）。
- **重要**：`HistoricalMapExperience.tsx` L304-308 `rendererFeatures = [...locationFeatures, ...(researchMode ? movementFeatures : [])]` → `battle-movements.geojson` 的 4 筆 production movement **只在researchMode 開啟時才餵給 renderer**。首頁預設（researchMode off）的「路線」＝ traces.geojson 那 13 筆（11 production 可見）。若 Codex 的任務是要讓 `battle-movements` 那組也出現在首頁，那是這一行要改，不是資料問題。
- 圖層面板（LAYER_DEFINITIONS，`HistoricalMapExperience.tsx` L219 起）顯示的 `battle-movement 4 / battle-corridors 2 / battle-directions 2 / historical-battle-traces 11` 是**寫死的 dataCount 字面值**，改資料筆數要同步（否則面板數字與實際不一致）。
- 無 WebGL／低記憶體裝置時降級 `atlas`：`chooseHistoricalRenderer`（`src/battle-replay/visualization/adapters/cesiumAdapter.ts` L89-97，無 WebGL / 初始化失敗 / `deviceMemory < 2` → `'atlas'`），由 `HistoricalMapExperience.tsx` L364-373 呼叫 → 只有 SVG 底圖與 POI，**沒有路線動畫**。

---

## 7. 給 Codex Astra 的硬限制（改壞就會紅的）

1. **不要填 10/27 的幾何**：`phases.at(-1).traceIds` 必須是 `[]`，且 `phaseAtProgress(phases, .84).id === 'HMP-06'`、`phases.length === 6`（`tests/battle-replay/historical-map-visualization.test.mjs` L409-417）。
2. **`registrationMethod` 必須維持 `'schematic_only'`**（collection metadata）— `validateHistoricalTraceCollection` L145 直接報錯；測試 L392 亦斷言。
3. **feature 筆數契約**（測試 L392-407）：總數 ≥ 13；`pla` 的 movement 型別且非 research 必須 **4**；`roc` movement 型別非 research **3**；`battle_front`/`defensive_line` 非 research **2**；`battle_area` 非 research **2**；`routes.geojson` features **0**；`relatedUnits` 全部長度 0。→ 要新增／刪除 production trace 必須同時改測試與本報告。
4. **幾何型別對應**（`validateHistoricalTraceFeature` L129-131）：`battle_area` 與 `historical_movement_corridor` 必須 Polygon；其餘必須 LineString/MultiLineString。
5. **`researchOnly` 必須等於 `(visibility === 'research')`**（L132）。
6. **`?raw` import 在 build 期解析**：`HistoricalMapExperience.tsx` L217-224 一載入就 `parseHistoricalTraceCollection` / `parseHistoricalTracePhases`，資料不合法 → **dev/build 直接 throw**，不是 runtime 警告。
7. **不可改的欄位**（`Guningtou_Trace_Manual_Correction_Guide_V0.8.3.md` §不得任意改動）：`sourceIds, sourceMapId, sourceImage, sourceTraceMethod, provenance, confidence, registrationMethod, reviewStatus, visibility, researchOnly, relatedLocations, visitorLabel, sourceLabel(label)`。本輪只動 **geometry / sourceGraphic.points** 與（經審查的）review 狀態。
8. `HistoricalMapExperience.tsx` 有多條**字串比對型測試**（測試 L437-455）：必須保留 `data-playback-overlay`、`function setTimelineDate` 等字串，重構時不要改名。
9. `src/components/map/three/ThreeHistoricalTerrainRenderer.tsx` 必須保留 `fitBattleMovement(features, historicalTraces)` 呼叫字串；`ThreeScene.ts` 必須保留 `fitBattleMovement(features: BattleMapFeature[], historicalTraces…` 簽名（測試 L437 起）。
10. `data/poi.json` 的 `pois.length` 必須是 **38**（`tests/v2/battle-route-coordinate-editor.test.mjs`）；工作台測試另斷言 traces 13 筆、`public/map-data/historical-battle-map.jpg` 存在且 >1000 bytes。
11. `data/battles/guningtou-1949/historical-battle-map-traces.geojson` 每筆**必須有 `sourceGraphic.points`**（≥2 點、`imageWidth/imageHeight > 0`，L134-137），工作台靠它做原圖對照。

---

## 8. 人工修正工作台（不必改碼就能改路線）

- 啟動：`cd D:/Hermes/Projects/1949 && npm run dev` → 開 <http://localhost:4321/1949-guningtou/dev/battle-route-coordinate-editor/>（最新，`src/pages/dev/battle-route-coordinate-editor.astro`）或 `/1949-guningtou/dev/historical-battle-map-registration/`（同一元件、舊路由）。兩頁都 `noindex,nofollow`。
- 元件：`src/components/dev/HistoricalBattleMapRegistrationEditor.tsx`（218 行起為主體）＋ `src/components/dev/BattleTraceReferenceMap.tsx`（Leaflet/OSM，`draggable:true` 拖 vertex）＋ `src/components/dev/historical-map-registration.css`。
- 行為：草稿存 `localStorage`；「匯出修改」下載 `historical-battle-map-traces.geojson`（也下載 registration json 若 anchors 有動）；**不會寫回 repo**——要人工覆蓋資料檔再跑驗證。
- 不用工作台、直接改 JSON 也完全可以：改 `geometry.coordinates`（同時改對應 `sourceGraphic.points`，索引一一對應），保持點數彈性（新增／刪點都合法，只要 ≥2）。

---

## 9. Codex Astra 的三種典型修改入口

**A. 只改「路線幾何位置」** → 改 `data/battles/guningtou-1949/historical-battle-map-traces.geojson`（座標＋sourceGraphic.points），跑 §10 驗證。
**B. 只改「動畫呈現／節奏」** →
   - 節奏：`historical-battle-phases.json` 的 `startProgress/endProgress`（注意 HMP-06 必須在 .84 起、必須 traceIds 空；`phaseAtProgress(phases,.84)` 必須仍是 HMP-06；測試 `traceVisualProgressAtProgress(front, phases, .99).opacity === 0`，`traceVisualProgressAtProgress(landing, phases, 0.08).reveal > 0`）。
   - 呈現：`src/components/map/three/ThreeHistoricalTraceLayer.ts`（箭頭移動 `updateArrowHead` L246、漸現 `applyProgress` L392、線寬 L310、抬升 L41）。
   - 播放速度／節奏換算：`HistoricalMapExperience.tsx` L350-352（18000 常數）與 `TimelineEngine`（`src/battle-replay/runtime/TimelineEngine.ts`）。
**C. 讓首頁也顯示 `battle-movements.geojson` 那組箭頭／走廊** → `HistoricalMapExperience.tsx` L304 的 `researchMode ? movementFeatures : []` 條件。
**D. 不要碰**：`locations.geojson` 座標、`routes.geojson`（保持空）、`data/battles/guningtou-1949/manifest.json`、`public/terrain/*`、`public/map-data/historical-battle-map.jpg`、任何 `[lang]/map`、時間軸頁、v2、POI 編輯器。

---

## 10. 驗證指令（順序照抄；bash 語法，本機 terminal 走 git-bash）

```bash
cd D:/Hermes/Projects/1949

# 1) 資料契約（會先 tsc build 到 node_modules/.cache/battle-replay，再驗 canonical package）
npm run validate:battle-data
#   既有已知狀態：會印 "Historical vertical slice: BLOCKED" 與 IMG-1944 GCP_COUNT_INSUFFICIENT /
#   GEOREFERENCE_PENDING warning → 屬既有內容狀態，不是你的改動弄壞；重點看有沒有 trace/first-party schema error。

# 2) battle-replay 測試（含 historical-map-visualization 的 13 筆/6 階段/空 10-27 斷言）
npm run test:battle-data

# 3) v2 測試（含工作台測試：traces 13 筆、poi 38 筆、地圖圖檔存在）
npm run test:v2
#   註：乾淨 checkout 可能因 gitignored 的 xiamen 像素 fail 1（見 1949-guningtou-site skill §9）：
#   npm run stage:xiamen-poc -- --from <某有 .local/aerial-poc/xiamen 的 checkout>
#   npm run stage:xiamen-poc -- --check

# 4) 版控／上線前的最終閘門（期望全綠 exit 0）
npm run verify:release
#   期望：build 328 page(s)、preview:guard 854 files、check:dist checked=16794 broken=0 outside_base=0
#        sitemap urls=318 missing=0 orphan_html=0、lang-triplets incomplete=0、test:v2 61 pass 0 fail、verdict=PASS
```

本機視覺確認（DEV，不需要 build）：

```bash
npm run dev
# 首頁（三語）：http://localhost:4321/1949-guningtou/zh-tw/
# 進入 3D 戰場 → 下方「播放」→ 看路線是否依 6 階段依序浮現、箭頭沿線移動
# DEV-only QA 參數：?renderer=cesium（注意：cesium 沒有 trace 動畫）、?qa=terrain-solid（只看地形）、?qa=camera-kinmen
```

交付：`git add -A && git commit -m "…"` 後 `npm run verify:release` 綠燈才 `git push origin HEAD`。
（另一台 agent 機正本 `C:\Users\user\Projects\1949-guningtou` 要 `git pull` 才看得到；沒 push 等於只有這台有。）

### 本機環境的坑（已踩過）
- terminal 是 git-bash 不是 PowerShell：`ls/grep/$HOME`，不要用 `Get-ChildItem`。
- `python -c "…"` 會被智慧閘門攔一次（已自動放行，但被攔就改寫成 `.py` 檔再跑）。
- `execute_code` 區塊 >10KB 常被擋 → 改 `write_file` + `terminal`。
- `npx tsc -p tsconfig.json --noEmit` 會吐一批 `v2/app/*.tsx: Property 'env' does not exist` 既有錯誤，不要為它改 v2。
- `npm test` 沒有這個 script；只有 `test:v2` / `test:battle-data` / `test:v4:quality`。

---

## 11. 檔案清單（一頁彙總，給 Codex 當 checklist）

```
D:/Hermes/Projects/1949/
├─ src/pages/[lang]/index.astro                                L85 首頁掛 <HeroMap/>
├─ src/components/hero/HeroMap.tsx                             薄包裝 → HistoricalMapExperience(compact)
├─ src/components/map/HistoricalMapExperience.tsx              控制器（資料 raw import、可見性、progress、播放 UI）
├─ src/components/map/historical-map.css                       地圖 UI 樣式（動畫無關，除非改外觀）
├─ src/components/map/three/ThreeHistoricalTerrainRenderer.tsx  React→ThreeScene 轉接
├─ src/components/map/three/ThreeScene.ts                      L347/L350/L614 場景、progress、rAF
├─ src/components/map/three/ThreeHistoricalTraceLayer.ts       ★ 路線動畫本體（18.5 KB）
├─ src/components/map/three/ThreeBattleMovementLayer.ts        行動箭頭／走廊圖層（首頁預設不餵資料）
├─ src/components/map/three/ThreeTerrainController.ts          地形高程取樣（路線貼地）
├─ src/components/map/three/{ThreeCartographicLayer,ThreePoiLayer,ThreeCameraController}.ts  周邊（非路線）
├─ src/battle-replay/visualization/historicalTraces.ts         ★ phase/progress 數學＋資料驗證＋標籤
├─ src/battle-replay/visualization/engine.ts                   圖層預設、3 個日期步進、座標投影
├─ src/battle-replay/visualization/movements.ts                battle-movements → BattleMapFeature
├─ src/battle-replay/visualization/types.ts / cameraPresets.ts 型別與鏡頭預設
├─ src/battle-replay/runtime/TimelineEngine.ts / BattlefieldEngine.ts  播放時鐘
├─ src/battle-replay/runtime/BattlefieldState.ts               researchMode 預設 false (L14)
├─ data/battles/guningtou-1949/historical-battle-map-traces.geojson   ★ 路線幾何（13 筆）
├─ data/battles/guningtou-1949/historical-battle-phases.json          ★ 6 階段 progress
├─ data/battles/guningtou-1949/historical-battle-map-registration.json  原圖套準狀態（schematic_only）
├─ data/battles/guningtou-1949/battle-movements.geojson                另一組 movement（首頁預設不顯示）
├─ data/battles/guningtou-1949/locations.geojson                       6 個 canonical 地點
├─ data/battles/guningtou-1949/routes.geojson                          空（測試斷言）
├─ public/map-data/historical-battle-map.jpg                   原圖（1000×641）overlay＋工作台對照
├─ public/terrain/guningtou-local.json                         地形高程資產
├─ src/pages/dev/battle-route-coordinate-editor.astro          ★ 修正工作台（dev-only）
├─ src/pages/dev/historical-battle-map-registration.astro       同元件舊路由
├─ src/components/dev/HistoricalBattleMapRegistrationEditor.tsx 工作台主體
├─ src/components/dev/BattleTraceReferenceMap.tsx               Leaflet 拖點對照圖
├─ src/components/dev/historical-map-registration.css
├─ tests/battle-replay/historical-map-visualization.test.mjs   L392 起：資料契約／phase／空 10-27／字串断言
├─ tests/v2/battle-route-coordinate-editor.test.mjs            工作台與 traces 13 筆
├─ scripts/validate-battle-data.mjs                            canonical package 驗證入口
├─ Guningtou_Trace_Manual_Correction_Guide_V0.8.3.md           人工修正 SOP（不可改欄位清單）
└─ docs/battle-replay/Guningtou_3D_Map_Architecture_V0.2.md    3D 地圖架構背景（其他 V0.6/V0.8 文件為史料審計）
```
