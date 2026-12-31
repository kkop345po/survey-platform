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

準備 JDK 21（包含 java 與 javac）、Node.js 22、MySQL Server 8 與 MySQL Workbench、npm 與 Git。Workbench 是操作工具，必須另外有正在執行的 MySQL Server。Gradle 由專案 Wrapper 提供，不必全域安裝 Angular CLI 或 Gradle；首次安裝需要網路下載相依套件。Windows 使用 PowerShell。Python 僅為可選的資料工具所需，以下啟動步驟不需要 Python。

### 1. 取得程式

```powershell
git clone https://github.com/kkop345po/survey-platform.git
cd survey-platform
```

下載 ZIP 也可以：先完整解壓縮，再於包含 README.md、DQ 與 backend 的資料夾開啟終端機，不要直接在 ZIP 內執行。先確認 `java -version`、`javac -version`、`node --version`、`npm --version` 可用。

### 2. 建立資料庫與專用帳號

使用 MySQL Workbench 的管理連線，依序執行：

1. `backend/database/01-create-database.sql`
2. `backend/database/03-create-survey-tables.sql`
3. `backend/database/04-member-account.sql`
4. `backend/database/05-link-member-submissions.sql`
5. `backend/database/06-member-owned-questionnaires.sql`
6. `backend/database/07-early-close-member-questionnaires.sql`
7. `backend/database/08-email-verification.sql`
8. 先完成下方初始化，將 `backend/database/02-create-app-user.example.sql` 複製到被忽略的 `backend/.local/create-app-user.sql`，用 Workbench 開啟這份本機副本，將密碼佔位文字換成自己設定的強密碼後執行。不要修改或提交已填入密碼的公開範本。若同名帳號已存在，請沿用正確密碼，勿刪除或重建帳號。

應用程式帳號只授予 `survey_db` 的 SELECT、INSERT、UPDATE、DELETE。建表與 migration 使用管理連線，後端採 `ddl-auto=validate`，不會自行重建資料庫。

### 3. 設定並啟動後端

```powershell
cd backend
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup-local.ps1
```

`setup-local.ps1` 只建立缺少的設定檔，不覆寫既有 MySQL 設定或管理金鑰，也不輸出金鑰。此指令只對這一次啟動的 PowerShell 使用執行政策參數，不更改系統政策。若組織政策禁止腳本，請依組織規範處理。

初始化後以文字編輯器開啟 `.local/mysql.properties`，將 `CHANGE_ME_LOCALLY` 改成第 2 步專用帳號的密碼；確認資料庫名稱 survey_db、連接埠 3306、帳號 survey_app 與本機一致。範本不能原封不動直接連線。若要複製帳號 SQL，執行：

```powershell
if (-not (Test-Path .local/create-app-user.sql)) { Copy-Item database/02-create-app-user.example.sql .local/create-app-user.sql }
```

回到 Workbench 完成帳號 SQL，再從專案根目錄執行 `powershell -NoProfile -ExecutionPolicy Bypass -File deploy/start-local-mail.ps1` 啟動本機測試信箱（HTTP 8025、SMTP 1025）。之後回到 backend 啟動後端。驗證信操作見 [Email 與登入設定](email-accounts.md)。舊的 `python database/setup-admin.py` 仍可選用，與 PowerShell 工具皆保留既有管理金鑰。

```powershell
.\gradlew.bat bootRun --console=plain
```

看到 `Started BackendApplication` 後保持終端機開啟；`bootRun` 持續執行是正常現象。健康檢查：

- Java：`http://127.0.0.1:8080/api/health`
- MySQL：`http://127.0.0.1:8080/api/health/database`

macOS／Linux 可使用 `./gradlew bootRun --console=plain`。不使用 `.local/mysql.properties` 時，也可透過 `SURVEY_DB_URL`、`SURVEY_DB_USERNAME`、`SURVEY_DB_PASSWORD` 環境變數設定；若該本機檔案已直接指定 datasource 值，請修改本機檔案，避免誤以為上述替代變數會覆蓋它。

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

### 5. 確認整條連線

後端與前端都保持執行，另開 PowerShell：

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/health
Invoke-RestMethod http://127.0.0.1:8080/api/health/database
Invoke-RestMethod http://localhost:4200/api/health/database
```

三個回應的 `status` 應為 `UP`。第三個同時驗證 Angular 代理與 MySQL。新資料庫列表為空是正常的；前往 `/admin`，在自己的電腦開啟 `backend/.local/admin.properties` 取得管理金鑰並登入，再新增第一份問卷。不要把該檔案或畫面貼到公開位置。不需要執行種子或 QA 測試就能啟動網站。

### 常見啟動問題

| 現象 | 處理 |
| --- | --- |
| 找不到 java／javac、找不到 Java 21 toolchain | 安裝 JDK 21，設定 JAVA_HOME 指向 JDK，重新開啟終端機 |
| Node unsupported | 使用 Angular 19 支援的 Node.js 22；不要因本機較新 Node 可建置就視為官方支援 |
| 找不到 npm.cmd | 部分 Node 管理器提供 npm.exe；使用 README 的 `npm` 指令即可 |
| Access denied／密碼錯誤 | 核對本機 mysql.properties 與專用帳號密碼；設定檔不會被初始化工具自動覆寫 |
| Connection refused／資料庫無法連線 | 啟動 MySQL Server，確認連接埠與 JDBC URL；Workbench 開著不代表 Server 已啟動 |
| Schema validation／缺 member_id | 在管理連線依順序執行 01、03、04、05、06、07、08 SQL，勿改成 ddl-auto=create 或刪表 |
| 8080／4200 已使用 | 不要重複啟動服務；若改後端連接埠，亦須調整 DQ/proxy.conf.json 並重啟前端 |
| MySQL datadir 出現 Illegal byte sequence | MySQL 自行建立的資料目錄請使用英文路徑；不要搬動正在使用的資料目錄 |
| npm ci／Gradle 首次下載失敗 | 確認套件與 Gradle 下載站網路或公司代理設定，再重試；不需複製 node_modules |

只執行程式建置／後端 H2 測試不會寫入 MySQL。既有資料庫在執行任何 migration 前應先做私人備份；本文件的「全新資料庫」步驟不應用來重建既有資料。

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

九組功能回歸分兩批完成；複製問卷測試補上等待題目完成渲染的檢查，穩定重跑後通過。測試用虛構會員與 QA 問卷結束後已清理，既有資料未重建或清空。這次上傳的是程式與驗證摘要，不含測試資料、帳密、執行日誌或測試截圖。詳細範圍見 [霧藍驗證摘要](../DQ/docs/mist-theme-verification.md)。
各輪細節見 [功能對照](../DQ/docs/requirements-comparison.md) 與 [附加功能說明](../DQ/docs/additional-features.md)。這些是開發環境驗證結果，不代表已完成公開部署。

## 設計參考

Codex 專案規則見 [AGENTS.md](../AGENTS.md)，既有設計基準見 [DESIGN.md](../DESIGN.md)。Threads 推薦 skills 的安裝、適用範圍與本輪實際改善見 [設計 skills 紀錄](../DQ/docs/design-skills.md)。

採用使用者選定的編輯排版風格：暖灰白底、深色明體大標題、深海藍操作重點、柔和圓角與留白分區，保留內文的繁體中文黑體閱讀字型。數字採 Bahnschrift，備援 Cascadia Code／Consolas。間距與對齊參考 [Carbon Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview) 及 [Ant Design Layout](https://ant.design/docs/spec/layout/)，並依 [unslop](https://github.com/heydamir/unslop) 調整文案、字型、圖示與資訊層次。實作沿用 Angular，不需引入 React 元件庫。來源及授權見 [CREDITS.md](../CREDITS.md)。

UI 改版前的程式備份保存在 [`backup-before-unslop`](https://github.com/kkop345po/survey-platform/tree/backup-before-unslop) 標籤；後續改版另存 commit。調整紀錄見 [UI/UX 說明](../DQ/docs/uiux-unslop.md)。資料庫備份仍僅留本機，不在公開 Git 歷史中。

## 本版介面更新

最新配色採霧藍／深海藍／暖灰白，按鈕、頁籤、插畫、圖表及分頁圖示同步更新。此次進一步清除舊紫色選取底、米色裝飾、綠色浮層與圖表軌道、舊版表單色彩，以及統計備用色盤；成功、警告與錯誤提示保留語意配色。


- 問卷探索加入原創問卷插畫與圖文開場；保留搜尋、狀態篩選及列表操作。
- 題目設計於寬螢幕採左側編輯、右側已加入題目；手機維持單欄。
- 登入、註冊與會員資料頁共用原創會員插畫、圓角表單及粗細字重層次；手機改為緊湊圖文區。
- 保留既有驗證、發布限制、會員權限、確認送出及資料儲存行為。
- 詳細參考與取捨見 [學姊版 UI/UX 對照](../DQ/docs/senior-ui-review.md)。原始 PDF、臨時 QA 問卷／會員、測試截圖及本機資料庫內容不納入這次備份。

MySQL 與會員測試可使用 E2E_WIDTH 指定 390 或 320，以實際操作驗證手機流程；需要先設定本機管理及資料庫連線，僅適用專用開發資料庫。執行中會短暫出現具唯一 QA 標記的測試資料，測試結束限定清理該次建立的紀錄。測試程式屬於原始碼，測試產生的紀錄與報告留在本機。

## 全新下載啟動驗證

已從 GitHub 另行 clone 乾淨副本，執行 npm ci、前端 build 與後端 bootJar；以獨立 MySQL 8.0.46 實例依序執行 01／03／04／05 SQL，建立只有 SELECT／INSERT／UPDATE／DELETE 的應用程式帳號。後端在 ddl-auto=validate 下成功啟動；Angular 透過代理取得 MySQL UP、顯示空白列表，產生的本機管理金鑰亦可正常登入並查詢空白管理列表。初始化工具重跑保留既有設定。

測試使用獨立連接埠 33307／18080／14200，未變更預設 3306／8080／4200 的現有服務或資料。本機驗證環境為 Windows、Java 21；乾淨相依安裝使用本機 npm，並另以 Node 22.24.0 成功完成 Angular 建置與開發服務啟動，再由瀏覽器確認頁面與 MySQL 代理健康檢查。Node 24 不在 Angular 19 支援範圍內，請依前置需求使用 Node 22。首次安裝可能回報相依套件稽核或安裝腳本警告，本次未自動升級框架或套用 audit fix --force。

## 使用限制

本專案目前為本機開發／學習系統，後端僅綁定 `127.0.0.1`。公開部署前仍需設定 HTTPS、正式環境來源、工作階段 cookie、監控與資料保護。公開原始碼不代表會公開本機網站或資料庫。

## 等待後端後再啟動前端

完成資料庫與本機設定後，可回到倉庫根目錄執行 `powershell -NoProfile -ExecutionPolicy Bypass -File start-local.ps1`。先確認後端及 MySQL UP，才啟動前端。若 8080 已被其他服務占用或 MySQL 尚未就緒，會停止並提供本機 log 路徑，不會停止原有程序或改資料。開發設定的資料來源切換目前收合在頁面上的「開發資料來源設定」；正式版不顯示此開發控制。

### 既有本機資料庫：會員自建問卷

本機 Flyway 預設關閉。已有資料時，先做私人備份，再以管理員執行 `backend/database/06-member-owned-questionnaires.sql`，只新增 member_quiz 表，不修改既有問卷／作答。已連線 Workbench 可執行 `backend/database/migrate-member-quizzes-workbench.py`，會核對既有資料筆數並將結果寫入忽略的 .local。新容器環境由 Flyway V3 自動建立。不要對既有庫自動 baseline 或重跑清表腳本。

提前關閉功能另需 `backend/database/07-early-close-member-questionnaires.sql`（closed_at欄位只新增一次）；已連線Workbench可改執行可重跑的 `migrate-early-close-workbench.py`。新容器由Flyway V4管理。不要清表或重設既有日期。
