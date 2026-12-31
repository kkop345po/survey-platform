# 問卷平台

Angular 19、Spring Boot 4、MySQL 的繁體中文動態問卷系統。支援問卷設計、草稿與發布、填寫確認、會員紀錄、作答管理與統計。

![霧藍問卷平台介面：空白環境示意，不含使用者資料](docs/media/platform-overview.png)

**Demo：尚未公開部署。** 主機／網域尚未選定，不提供無法使用的 Demo 連結。既有開發資料不會自動公開。Docker 部署與正式設定見 [部署指南](docs/deployment.md)。

## 快速開始

安裝 Docker Desktop（Linux containers）後，在倉庫根目錄執行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File deploy/start.ps1
```

Linux：`sh deploy/start.sh`。開啟 **http://localhost:8088**。第一次會下載映像、建置服務，建立新的獨立 MySQL volume，執行 Flyway migration；不匯入或改動既有資料庫。重跑保留秘密與資料。

沒有 Docker 時，依 [本機 Java／Angular／MySQL 啟動說明](docs/local-development.md) 完成第一次設定後，可在根目錄執行 `powershell -NoProfile -ExecutionPolicy Bypass -File start-local.ps1`。此工具先等後端與 MySQL 健康檢查通過再啟動前端，不會停止既有程序、覆寫設定或啟用本機 migration。

## 功能

- 即時搜尋、日期／狀態篩選與分頁。
- 問卷新增、題目編輯／排序、範本匯入匯出、草稿／發布與狀態限制。
- 單選、複選、文字回答；必填與格式驗證、唯讀確認、返回修改、Email 去重。
- 私人作答列表／詳情、圓餅與長條統計、CSV 匯出；選項比例以本題全部選取次數為分母。
- 會員「我的問卷」：建立／編輯自己的問卷、儲存草稿、公開發布或僅限專屬連結填寫、提前關閉收件；私人問卷統計只供擁有者／管理員查看。使用方式見 [會員問卷](docs/member-questionnaires.md)。
- 會員註冊／登入、修改資料／密碼、自己的作答紀錄；已填寫問卷灰底停用，後端按會員與 Email 阻擋重複送出。

評分／是非／日期／時間題型、條件跳題、拖曳排序、交叉分析與 Excel 匯出仍屬後續功能，不把尚未完成項目列為可用功能。

## 部署與安全

- Caddy 同網域提供前端與 `/api`，正式網域可啟用 HTTPS；後端與 MySQL 不直接公開。
- HttpOnly、SameSite=Strict，正式 Secure cookie；Origin 白名單、自訂請求標頭及跨站 Fetch Metadata 檢查。
- 正式容器對登入／註冊及送出作答限流，429 回應含 Retry-After。
- 新環境由 Flyway 管理 V1／V2／V3／V4；既有本機資料庫不自動 baseline／清表。
- [部署步驟、主機選擇、限流限制與既有資料接管](docs/deployment.md)。

## 開發與驗證

```powershell
cd DQ
npm ci
npm run build
npm test -- --watch=false --browsers=ChromeHeadless
cd ../backend
.\gradlew.bat test bootJar --console=plain
```

Node 22、JDK 21；後端單元／整合測試使用獨立 H2。GitHub Actions 會建置前後端、執行測試，並於全新 runner 啟動 Compose 驗證 migration、代理與存取控制。CI 設定存在不代表每一輪已通過，請查看 Actions 實際結果。

部分舊 MySQL 瀏覽器測試仍依賴開發資料集；現階段未將它們當成全新下載必跑條件。容器 smoke 從空白資料庫開始，不需要開發者帳密。歷史驗證與介面說明移至 [本機開發文件](docs/local-development.md)、[霧藍驗證摘要](DQ/docs/mist-theme-verification.md)及 [功能對照](DQ/docs/requirements-comparison.md)。

可用性改動與參考取捨見 [UI/UX 紀錄](docs/usability-review.md)。

## 資料與權利

公開倉庫只包含程式、migration、無機密範本、原創插畫與測試程式。`.local`、`.env`、帳密、管理金鑰、資料庫 dump、會員／作答、CSV、原始 PDF、暫存截圖與測試產物不上傳。

`docker compose down` 保留資料；不要使用 `down -v`。程式備份不等於資料庫備份。保護措施見 [SECURITY.md](SECURITY.md)，設計見 [DESIGN.md](DESIGN.md)，外部參考見 [CREDITS.md](CREDITS.md)。

依擁有者選擇，**暫不新增 LICENSE，也未授予本專案通用的開源使用授權**。公開可讀不等於已授權重用；第三方素材／套件仍依各自授權。
