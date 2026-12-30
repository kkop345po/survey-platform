# 部署版本驗證紀錄

## 已實際通過

- Spring Boot 後端 53 項測試及 bootJar 建置。
- Angular production build；修正 CSP 下 critical CSS 的行內 onload 被阻擋問題，改用正常 stylesheet 載入，未放寬 script-src。
- 官方 Docker Compose CLI 的 config --quiet 驗證。
- 獨立 MySQL 8.0.46、獨立連接埠與 schema，Flyway 從空白執行 V1、V2；後端 ddl-auto=validate 成功。
- Flyway 重啟驗證資料／migration 數量不變；既有正式開發 schema 未執行 migration。
- Caddy 2.11.9 設定 validate、靜態 production 前端與同來源 API proxy。
- 空白測試庫端到端 28 項：動態建立問卷 ID、編輯題目、發布、註冊、填寫／確認／送出、統計、修改會員資料／密碼、使用新密碼登入、390／320px 會員頁／歷史／統計、私人管理資料、已填寫灰底停用、直接網址與 API 重填拒絕、CSRF 與 429 限流。
- 登入 Set-Cookie 實際包含 Secure、HttpOnly、SameSite=Strict。

## 尚不能宣稱完成

本機沒有 Docker daemon，因此沒有在本機執行完整 image build／Compose 容器啟動。GitHub Actions 已觸發，但最後查詢仍等待 hosted runner；不可把 config 驗證或原生程序整合測試當作容器執行成功。請以 Actions 實際結果為準。

尚無主機／網域，未購買服務、未公開部署、未驗證公開 CA 憑證與外部網路登入。部署選項與步驟見 deployment.md。

## 資料保護

本次寫入只在獨立臨時 MySQL 實例與 deploy_verify 前綴 schema。現有 survey_db 不清空、不 baseline、不搬上線。測試秘密、虛構會員、問卷及作答留在私人測試位置，不上傳 GitHub。不新增 LICENSE，依擁有者決定保留現有權利。
