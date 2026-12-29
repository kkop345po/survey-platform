# 問卷平台

以 Angular、Spring Boot 和 MySQL 製作的繁體中文動態問卷系統，涵蓋問卷設計、發布、填答、作答確認、回饋查詢與統計分析。

這個公開倉庫備份前後端程式、資料表結構、設定範本與測試；**不包含本機資料庫內容、帳密、管理金鑰、會員資料、作答下載檔或原始需求 PDF**。Clone 後不會取得開發者本機的問卷與作答。

## 功能

| 使用情境 | 功能 |
| --- | --- |
| 問卷探索 | 即時標題搜尋、日期區間、狀態篩選、分頁 |
| 填寫問卷 | 姓名／手機／Email、選填年齡、單選／複選／文字題、必填與格式驗證 |
| 確認送出 | 同分頁暫存、唯讀確認、返回修改、正式送出才入庫、同問卷 Email 去重 |
| 問卷管理 | 新增、編輯、草稿、發布、狀態限制、批次刪除、複製為新問卷 |
| 題目設計 | 新增／編輯／排序／批次移除、選項與必填設定、未完成編輯恢復、發布前預覽 |
| 回饋與分析 | 私人作答列表與詳情、圓餅／長條圖、文字回答、統計 CSV、問卷分享 |
| 範本與備份 | 問卷 JSON 範本匯入／匯出；管理員作答 CSV，支援搜尋及跨頁匯出 |
| 會員 | 註冊、登入、資料修改、密碼變更、自己的填寫紀錄與詳情 |

問卷已開始或已結束時不能修改與刪除，避免既有作答失去對應題目。匿名填答與會員填答皆可使用；歷史匿名作答不會因註冊相同 Email 而自動歸戶。

## 技術與目錄

- 前端：Angular 19、TypeScript、SCSS、Angular Material 日期元件。
- 後端：Java 21、Spring Boot 4.2.1、Spring Data JPA、Gradle Wrapper。
- 資料庫：MySQL 8；後端測試使用獨立 H2 記憶體資料庫。
- 瀏覽器測試：Playwright／Microsoft Edge。

```text
DQ/                      Angular 前端
  src/app/               頁面、共用元件、資料與會員服務
  src/styles/            共用間距與響應式版面
  scripts/               瀏覽器回歸測試
  docs/                  功能對照、附加功能與設計紀錄
backend/                 Spring Boot 後端
  src/main/              API、服務、Entity、Repository、權限
  src/test/              後端測試與 H2 設定
  database/              建表 SQL、設定與虛構資料工具
  .local.example/        不含真實密碼的連線設定範本
```

## 本機啟動

準備 Java 21、Node.js 22、MySQL 8、npm 與 Git。Gradle 由專案 Wrapper 提供，不必另外全域安裝。

### 1. 取得程式

```powershell
git clone https://github.com/kkop345po/survey-platform.git
cd survey-platform
```

### 2. 建立資料庫與專用帳號

使用 MySQL Workbench 的管理連線，依序執行：

1. `backend/database/01-create-database.sql`
2. `backend/database/03-create-survey-tables.sql`
3. `backend/database/04-member-account.sql`
4. `backend/database/05-link-member-submissions.sql`
5. `backend/database/02-create-app-user.example.sql`：**先在本機替換密碼佔位文字，再執行；不要將填入密碼的版本提交。**

應用程式帳號只授予 `survey_db` 的 SELECT、INSERT、UPDATE、DELETE。建表與 migration 使用管理連線，後端採 `ddl-auto=validate`，不會自行重建資料庫。

### 3. 設定並啟動後端

```powershell
cd backend
New-Item -ItemType Directory -Force .local
Copy-Item .local.example/mysql.properties .local/mysql.properties
python database/setup-admin.py
```

將 `.local/mysql.properties` 的帳號與密碼改為剛建立的專用帳號。`setup-admin.py` 會產生隨機管理金鑰至 `.local/admin.properties`；若檔案已存在，不會覆寫。Python 只供設定／種子工具使用，後端本身仍由 Java 執行。

```powershell
.\gradlew.bat bootRun --console=plain
```

看到 `Started BackendApplication` 後保持終端機開啟；`bootRun` 持續執行是正常現象。健康檢查：

- Java：`http://localhost:8080/api/health`
- MySQL：`http://localhost:8080/api/health/database`

macOS／Linux 可使用 `./gradlew bootRun --console=plain`。連線也可透過 `SURVEY_DB_URL`、`SURVEY_DB_USERNAME`、`SURVEY_DB_PASSWORD` 環境變數設定。

### 4. 啟動前端

另開終端機，在倉庫根目錄執行：

```powershell
cd DQ
npm ci
npm start
```

開啟 `http://localhost:4200`。前端 `/api` 請求由開發代理轉至 `127.0.0.1:8080`。

- 問卷探索：`/`
- 管理工作台：`/admin`
- 會員註冊／登入：`/member/register`、`/member/login`

首次管理登入使用本機 `.local/admin.properties` 中的金鑰。登入後可由「設定管理員帳號」建立 Email／密碼管理員；公開會員註冊不會取得管理員權限。**不要把金鑰貼在 issue、截圖或公開文件。**

## 資料與備份範圍

預設使用 MySQL，需同時啟動資料庫、後端與前端。新建資料庫一開始沒有問卷，可由工作台新增；畫面上的「本機示範」是明確切換的獨立瀏覽器資料，不會回寫 MySQL。

`backend/database/sample-surveys.json` 是純虛構問卷內容，可以搭配種子工具建立測試資料。現有開發資料的 ID 與種子執行紀錄保存在被忽略的 `.local`；部分 MySQL 瀏覽器測試依賴該本機資料集，移植時需調整 fixture，不能假設新資料庫具備相同 ID。

| 納入公開 Git | 僅留本機，不上傳 |
| --- | --- |
| 前後端原始碼、測試、鎖定檔 | `node_modules`、`.gradle`、`.angular` |
| 建表與 migration SQL | 資料庫 dump、實際會員與作答 |
| 不含真實密碼的設定範本 | `.local`、`.env`、帳密、管理金鑰 |
| README 與操作／設計文件 | 原始需求 PDF、內部工作筆記 |
| Gradle Wrapper | 編譯結果、測試報告、下載 CSV、暫存截圖 |

程式備份不等於資料庫備份。正式資料請另外在受控的本機位置備份，不要放入公開倉庫。匯入問卷範本會建立新草稿，不覆蓋既有問卷；CSV 匯出預設不含基本資料欄位，但文字回答保留原文，並非自動匿名化。

## 驗證

```powershell
# 前端編譯
cd DQ
npm ci
npm run build

# Angular 測試，需本機 Chrome
npm test -- --watch=false --browsers=ChromeHeadless

# 後端完整測試，不會修改本機 MySQL
cd ../backend
.\gradlew.bat test --console=plain
```

Windows 只有 Edge 時，可在具備 Playwright 的環境執行 `node scripts/test-edge.mjs`。設定 `PLAYWRIGHT_MODULE` 可指向已安裝的 Playwright ESM 模組。純前端示範流程可用 `BASE_URL=http://127.0.0.1:4200` 配合 `scripts/frontend-e2e.mjs` 驗證。

`DQ/scripts/core-regression.mjs` 包含主要流程、會員、圖表及範本／CSV 的本機整合測試；執行前請確認專用測試資料與管理設定已就緒。它會建立有標記的臨時資料並限定清理範圍，請勿直接對正式營運資料庫執行。

霧藍色調全面檢查已完成，以下為本次實際驗證結果：

| 驗證範圍 | 結果 |
| --- | --- |
| Angular 單元測試 | 51 項通過 |
| 後端測試（強制重跑，非僅使用快取結果） | 46 項通過 |
| 九組主要與附加功能回歸：前端、MySQL寫入、管理紀錄、題目編輯、複製、已結束統計、會員、增強及附加功能 | 518 項通過 |
| 320px 手機完整填答與會員操作（含虛構會員註冊、登入、修改資料、變更密碼） | 各 23 項通過 |
| 字型、對比度、配色與圖表 | 16 項通過 |
| 1440／1024／768／390／320px 共用版面 | 94 項通過 |
| 填寫、確認、統計頁四種寬度 | 12 項通過 |
| Production build | 通過 |

九組功能回歸分兩批完成；複製問卷測試補上等待題目完成渲染的檢查，穩定重跑後通過。測試用虛構會員與 QA 問卷結束後已清理，既有資料未重建或清空。這次上傳的是程式與驗證摘要，不含測試資料、帳密、執行日誌或測試截圖。詳細範圍見 [霧藍驗證摘要](DQ/docs/mist-theme-verification.md)。
各輪細節見 [功能對照](DQ/docs/requirements-comparison.md) 與 [附加功能說明](DQ/docs/additional-features.md)。這些是開發環境驗證結果，不代表已完成公開部署。

## 設計參考

Codex 專案規則見 [AGENTS.md](AGENTS.md)，既有設計基準見 [DESIGN.md](DESIGN.md)。Threads 推薦 skills 的安裝、適用範圍與本輪實際改善見 [設計 skills 紀錄](DQ/docs/design-skills.md)。

採用使用者選定的編輯排版風格：暖灰白底、深色明體大標題、深海藍操作重點、柔和圓角與留白分區，保留內文的繁體中文黑體閱讀字型。數字採 Bahnschrift，備援 Cascadia Code／Consolas。間距與對齊參考 [Carbon Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview) 及 [Ant Design Layout](https://ant.design/docs/spec/layout/)，並依 [unslop](https://github.com/heydamir/unslop) 調整文案、字型、圖示與資訊層次。實作沿用 Angular，不需引入 React 元件庫。來源及授權見 [CREDITS.md](CREDITS.md)。

UI 改版前的程式備份保存在 [`backup-before-unslop`](https://github.com/kkop345po/survey-platform/tree/backup-before-unslop) 標籤；後續改版另存 commit。調整紀錄見 [UI/UX 說明](DQ/docs/uiux-unslop.md)。資料庫備份仍僅留本機，不在公開 Git 歷史中。

## 本版介面更新

最新配色採霧藍／深海藍／暖灰白，按鈕、頁籤、插畫、圖表及分頁圖示同步更新。此次進一步清除舊紫色選取底、米色裝飾、綠色浮層與圖表軌道、舊版表單色彩，以及統計備用色盤；成功、警告與錯誤提示保留語意配色。


- 問卷探索加入原創問卷插畫與圖文開場；保留搜尋、狀態篩選及列表操作。
- 題目設計於寬螢幕採左側編輯、右側已加入題目；手機維持單欄。
- 登入、註冊與會員資料頁共用原創會員插畫、圓角表單及粗細字重層次；手機改為緊湊圖文區。
- 保留既有驗證、發布限制、會員權限、確認送出及資料儲存行為。
- 詳細參考與取捨見 [學姊版 UI/UX 對照](DQ/docs/senior-ui-review.md)。原始 PDF、臨時 QA 問卷／會員、測試截圖及本機資料庫內容不納入這次備份。

MySQL 與會員測試可使用 E2E_WIDTH 指定 390 或 320，以實際操作驗證手機流程；需要先設定本機管理及資料庫連線，僅適用專用開發資料庫。執行中會短暫出現具唯一 QA 標記的測試資料，測試結束限定清理該次建立的紀錄。測試程式屬於原始碼，測試產生的紀錄與報告留在本機。

## 使用限制

本專案目前為本機開發／學習系統，後端僅綁定 `127.0.0.1`。公開部署前仍需設定 HTTPS、正式環境來源、工作階段 cookie、監控與資料保護。公開原始碼不代表會公開本機網站或資料庫。
