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

本機 Email 測試使用 Mailpit，收信介面為 **http://localhost:8025**；`start-local.ps1` 會一併啟動。驗證信僅在本機接收，不會寄到外部信箱。既有本機資料庫升級前先做私人備份，再依 [Email 設定與升級說明](docs/email-accounts.md) 新增所需欄位與資料表；不要重新建庫。

## 功能

- 即時搜尋、日期／狀態篩選與分頁。
- 問卷新增、題目編輯／排序、範本匯入匯出、草稿／發布與狀態限制。
- 單選、複選、文字回答；必填與格式驗證、唯讀確認、返回修改、Email 去重。
- 私人作答列表／詳情、圓餅與長條統計、CSV 匯出；選項比例以本題全部選取次數為分母。
- 會員「我的問卷」：建立／編輯自己的問卷、儲存草稿、公開發布或僅限專屬連結填寫、提前關閉收件、複製為獨立新草稿；私人問卷統計只供擁有者／管理員查看。使用方式見 [會員問卷](docs/member-questionnaires.md)。
- 忘記密碼：Email 驗證碼重設、密碼格式檢查、舊登入失效；使用方式見 [忘記密碼](docs/password-reset.md)。
- 會員 Email 驗證／換信箱、本機測試收信、登入勾選後才記住帳號（不存密碼）；操作見 [Email 與登入設定](docs/email-accounts.md)。
- 會員註冊／登入、修改資料／密碼、自己的作答紀錄；已填寫問卷灰底停用，後端按會員與 Email 阻擋重複送出。

評分／是非／日期／時間題型、條件跳題、拖曳排序、交叉分析與 Excel 匯出仍屬後續功能，不把尚未完成項目列為可用功能。

## 部署與安全

- Caddy 同網域提供前端與 `/api`，正式網域可啟用 HTTPS；後端與 MySQL 不直接公開。
- HttpOnly、SameSite=Strict，正式 Secure cookie；Origin 白名單、自訂請求標頭及跨站 Fetch Metadata 檢查。
- 正式容器對登入／註冊及送出作答限流，429 回應含 Retry-After。
- 新環境由 Flyway 管理 V1～V5；V5 加入 Email 驗證。既有本機資料庫不自動 baseline／清表。
- 更改信箱需確認目前密碼並驗證新信箱，成功後其他裝置需重新登入；既有問卷所有權與作答快照保留。公開部署須另接真實 SMTP，不能使用本機測試信箱代替。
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

### Email 與會員功能驗證（前一輪）

| 範圍 | 已完成內容 |
| --- | --- |
| Email 驗證 | 本機 SMTP 收信、驗證碼過期、嘗試次數與重寄限制 |
| 更改信箱 | 目前密碼及新信箱驗證、舊登入失效、原有問卷與作答保留 |
| 複製自己的問卷 | 建立獨立草稿、重新建立題目／選項與分享連結、不複製作答 |
| 登入設定 | 預設清空、自行勾選才記住 Email、不保存密碼 |

前一輪後端 **68 項**、Angular **59 項**、瀏覽器 **175 項**檢查通過，前後端建置成功；涵蓋 320／390／768／1440px 的相關會員頁操作。詳細測試範圍與限制見 [實際驗證紀錄](docs/email-verification-testing.md)。臨時會員、問卷、作答與驗證信均已限定範圍清理，既有資料保留。

上述為本機驗證結果；未完成真實外寄、Docker 執行或公開部署，亦不把尚未確認的遠端 CI 結果列為通過。

### 最新忘記密碼驗證

登入頁與管理員的信箱密碼登入均提供忘記密碼入口。透過本機 Email 驗證碼設定新密碼；驗證碼 10 分鐘有效、最多 5 次嘗試、重寄需間隔 60 秒。重設成功後，所有舊登入失效，需使用新密碼重新登入。

| 本次驗證範圍 | 實際結果 |
| --- | --- |
| 後端完整測試 | 83 項通過 |
| Angular 單元測試 | 62 項通過 |
| 忘記密碼的本機 SMTP／MySQL／瀏覽器流程 | 38 項通過 |
| 既有 Email 驗證、換信箱、問卷複製及登入設定回歸 | 42 項通過 |
| 前後端建置 | 通過 |

瀏覽器檢查合計 **80 項**，包含手機版、錯碼與重寄限制、舊密碼及舊登入失效，以及會員身分、問卷、作答詳情與統計保留。操作、限制與重現方式見 [忘記密碼說明](docs/password-reset.md)。沿用既有驗證碼資料表，這次不需要資料庫升級。

這些結果來自本機測試；未接真實外寄服務、未執行本輪 Docker runtime 或公開部署驗收。測試程式與結果摘要可公開，本機驗證信、臨時測試紀錄、執行日誌及截圖不納入 Git。

## 資料與權利

公開倉庫只包含程式、migration、無機密範本、原創插畫與測試程式。`.local`、`.env`、帳密、管理金鑰、資料庫 dump、會員／作答、CSV、原始 PDF、暫存截圖與測試產物不上傳。

`docker compose down` 保留資料；不要使用 `down -v`。程式備份不等於資料庫備份。保護措施見 [SECURITY.md](SECURITY.md)，設計見 [DESIGN.md](DESIGN.md)，外部參考見 [CREDITS.md](CREDITS.md)。

依擁有者選擇，**暫不新增 LICENSE，也未授予本專案通用的開源使用授權**。公開可讀不等於已授權重用；第三方素材／套件仍依各自授權。
