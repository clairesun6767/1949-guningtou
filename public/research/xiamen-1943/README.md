# 廈門二戰時期航照候選資料集

本目錄保留研究 metadata。八張使用者提供影像的原始候選檔仍保留在本機 ignored 目錄：

`.local/aerial-poc/xiamen/`

## 乾淨 clone 後缺像素時（必要步驟）

像素不進 Git（`assetPolicy: LOCAL ONLY — PIXELS NOT IN GIT`，`.gitignore` 的 `/.local/aerial-poc/`），所以任何 clone 都只有 metadata。要在本機跑 `npm run test:v2` 之前先 stage 並驗證：

```bash
npm run stage:xiamen-poc -- --from <放這 8 張 jpg 的目錄>   # 複製後逐檔比對 manifest 的 bytes + sha256
npm run stage:xiamen-poc -- --check                         # 只驗證，不複製；drift 即 exit 1
```

- 腳本：`scripts/stage-xiamen-poc.mjs`；找不到來源目錄時 exit 2 並列出八個需要的檔名，不會靜默失敗。
- 驗證基準是本目錄 `manifest.json` 的 `photos[].bytes` 與 `photos[].sha256`，不符即 exit 1 並列出不符檔。
- `tests/v2/xiamen-aerial.test.mjs` 缺檔時會直接印出上述指令，不再只吐 falsy assertion。

## 目前狀態

- Dataset ID：`XIAMEN_WWII_AERIAL_UNVERIFIED_01`
- 顯示名稱：廈門二戰時期航照候選資料
- claimedDate：`1943-11-22`（使用者提供；尚未由原始館藏證明）
- verifiedDate：`null`
- 日期標籤：`DATE UNVERIFIED`
- 影像字串 clue：`53-8-12`、`53-8-20`；只作 provenance clue，不自行解讀。
- 空間狀態：未完成 GCP、正射校正、RMSE 或拼接。
- 原型用途：`EVIDENCE / GEOREGISTRATION RESEARCH`。
- 權利狀態：使用者已確認可供本專案內測版使用；原始來源與日期仍需研究者確認。
- Git policy：原始候選檔仍不放在此 research 目錄；經明確授權的內測展示副本放在 `public/media/guningtou/xiamen-aerial/`，頁面標示為 research candidate，不視為已驗證史料。

網站會在典藏頁顯示 8 張內測展示副本，並保留本 manifest 的未考證狀態；若展示副本不存在，仍應回到 metadata fallback，不得留下 broken image。

完整清單、SHA-256、來源優先序與 GCP workflow 請見 [`v2/docs/XIAMEN_1943_AERIAL_POC_REPORT.md`](../../../v2/docs/XIAMEN_1943_AERIAL_POC_REPORT.md)。
