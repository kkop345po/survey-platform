# Email 驗證、換信箱與登入設定

目前使用 **Mailpit 本機測試信箱**。信件由本機 SMTP 接收，不會送到 Gmail 等外部信箱；這只驗證開發流程，不能視為真實信箱所有權認證，也不能直接用於正式服務。

## 本機使用

1. 完成 MySQL 設定與資料表更新後，在專案根目錄執行 `powershell -NoProfile -ExecutionPolicy Bypass -File start-local.ps1`。它會先啟動本機收信工具，再啟動後端與前端。
2. 開啟 http://localhost:4200/member/register 註冊。畫面會進入「確認你的信箱」。
3. 開啟 http://localhost:8025，在剛填入的收件地址找到驗證信，輸入其中的 6 位數字。
4. 驗證後可建立自己的問卷、以會員身分送出作答。既有會員保留原本使用權限，不強制重新驗證。

單獨啟動收信工具：`powershell -NoProfile -ExecutionPolicy Bypass -File deploy/start-local-mail.ps1`。首次需網路下載官方 Windows x64 版本 v1.35.1，下載檔會比對固定 SHA256；後續沿用本機檔案。工具和收信內容都存放於被 Git 忽略的 `.local/mailpit/`，HTTP 8025 與 SMTP 1025 僅綁定 127.0.0.1。不設定外寄／轉寄。

手動啟動後端時也要先啟動 Mailpit；如果無法投遞驗證信，註冊會回報錯誤並回滾，不留下半完成帳號。非 Windows 可使用官方 Mailpit 安裝方式，將 HTTP／SMTP 同樣綁定 loopback，或使用根目錄 Compose。Compose 預設開啟 http://localhost:8088 和 http://localhost:8025，本機 MySQL 不會被替換。

## 變更 Email

在「會員資料」下方填入新信箱與**目前密碼**，按「寄送新信箱驗證碼」。目前帳號不會立即改變；到新信箱取碼並按「驗證並變更信箱」後才生效。

- 原會員 ID、密碼、問卷所有權及作答紀錄保留；已提交作答的舊 Email 快照不覆寫。
- 成功後以新 Email 登入；其他裝置的舊登入狀態失效，目前裝置重新建立工作階段。
- 已被使用的 Email、錯誤密碼、無效驗證碼都不會替換帳號。
- 信箱填錯的新會員仍能進會員資料，確認密碼後改至正確信箱並驗證。
- 6 位數字驗證碼有效 10 分鐘、單次使用、最多 5 次嘗試；重寄需間隔 60 秒，新碼取代舊碼。資料庫只保存加隨機 nonce 的雜湊，不回傳或記錄明碼。

## 記住帳號

登入表單預設空白。「記住我的帳號」必須自行勾選，成功登入後才在該瀏覽器保存 Email；不保存密碼、驗證碼或登入權杖。取消勾選立即移除記住的帳號。共用電腦請不要使用。

頁面關閉預設 autocomplete，登入欄位取得焦點後才可輸入，減少瀏覽器自動填入；使用者仍可自行貼上或選擇密碼管理器。瀏覽器或擴充套件可能忽略網站提示，如仍自動填入，需在該瀏覽器關閉此網站的自動填入設定。

## 資料表與升級

新 Docker 資料庫由 Flyway V5 新增 `member_account.email_verified` 與 `email_challenge`。既有本機 Flyway 仍關閉：先私人備份，再以管理連線執行 `backend/database/08-email-verification.sql`；該 SQL 僅執行一次，不要重新執行建表或改用 Hibernate create。Workbench 增量工具 `migrate-email-workbench.py` 會檢查欄位是否存在並比對原有七張表筆數；需要已連線的管理員 SQL 編輯器，結果僅寫入 `.local`。

舊帳號欄位預設為已驗證以維持既有使用權限；新註冊由服務明確設為未驗證。這是舊系統相容策略，不表示曾實際驗證過舊信箱。

## 正式環境

正式公開網址會拒絕 `survey.mail.mode=local`、關閉驗證或未啟用 SMTP STARTTLS 的組態。必須另接真實 SMTP，設定 `SURVEY_MAIL_MODE=smtp`、`SURVEY_MAIL_HOST`、`SURVEY_MAIL_PORT`、`SURVEY_MAIL_FROM`、`SURVEY_MAIL_AUTH=true`、`SURVEY_MAIL_TLS=true` 及服務商帳密。敏感值僅置於主機秘密或被忽略的私人環境檔；不放 Git、README 或 image。服務商通常還需要寄件網域與 DNS 驗證，現階段沒有寄信服務，不宣稱已完成真實外寄。

正式單實例另限制每個來源 IP 的驗證信請求合計每小時 10 次；帳號仍有 60 秒重寄限制和 5 次驗證限制。多人共用 NAT 會共享 IP 配額，多實例需另做共享限流。

官方工具說明：[Mailpit 安裝](https://mailpit.axllent.org/docs/install/)。

忘記登入密碼時，使用 [忘記密碼流程](password-reset.md)。無須目前密碼，但必須取得目前信箱的有效重設驗證碼；原有資料保留。
