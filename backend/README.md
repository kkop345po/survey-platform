# 動態問卷後端

Java 21 / Spring Boot 4.2.1 / MySQL 8。主要問卷流程已串接，會員功能採額外資料表擴充。

## 本機啟動

在這個目錄執行 `start-backend.cmd`，或執行 `gradlew.bat bootRun --console=plain`。

- Java 檢查：http://localhost:8080/api/health
- MySQL 檢查：http://localhost:8080/api/health/database

MySQL 資料庫為 `survey_db`，專用帳號為 `survey_app`（若原本已有同名帳號，設定工具會選擇另一個名稱，避免重設既有密碼）。

帳密自動從 `.local/mysql.properties` 載入；該目錄不會提交至 Git，也不會包進 JAR。請不要上傳或分享 `.local`。環境變數 `SPRING_DATASOURCE_*` 仍可覆寫設定。

目前已建立五張問卷資料表與會員帳號表、Entity、Repository、查詢及寫入 API。Hibernate 啟動時會驗證結構（validate），不會自動更動資料表。

## 一次性資料庫設定

`database/setup-workbench.py` 使用 MySQL Workbench 官方腳本介面，重用已登入的 `root@localhost` 連線。它建立資料庫、建立隨機密碼的新專用帳號，並只授予 `survey_db` 的 SELECT、INSERT、UPDATE、DELETE。重跑時保留已設定的密碼，不刪資料或重設其他帳號。

## 驗證

執行 `gradlew.bat test bootJar --console=plain`。測試使用獨立 H2 記憶體資料庫，不會更動本機 MySQL。

## 資料表

結構定義：`database/03-create-survey-tables.sql`。

- `quiz`：問卷標題、說明、日期、發布狀態與版本號。
- `question`：問卷的題目、順序、題型與必填設定。
- `question_option`：單選／複選題的選項文字與順序。
- `quiz_submission`：每次正式送出的紀錄，以及當時的姓名、手機、Email、年齡。`email_normalized` 自動去空白並轉小寫，和問卷 ID 組成唯一鍵。
- `quiz_answer_detail`：每個問題的實際回答。單選／文字各一筆，複選每個選取的選項各一筆；未填的選填題不建立回答明細。

回答明細的複合外鍵確保填寫紀錄與題目屬於同一份問卷，選項屬於對應題目。`answer_slot` 是資料庫產生欄位，不需程式手動填寫，用來防止單選／文字重複回答或複選重複選項。

已存在作答的問卷、題目和選項不允許直接刪除；沒有作答的問卷刪除時會連同其題目與選項移除。QuizWriteService 會驗證是否允許編輯、問卷是否開放、必填題與選項歸屬。

`version` 已對應 JPA 的 @Version。修改、發布與作答都必須帶上讀取時的版本；過期回傳 409。寫入流程對同一份問卷取得資料庫鎖，避免修改與作答互相競爭，也避免同時送出的相同 Email 建立兩份紀錄。

資料庫結構驗證：在 backend 目錄執行 `python database/verify-schema.py --mysql "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe"`。測試使用負數 ID 的虛構資料並於交易結束時回復，不留下紀錄。

## 問卷查詢 API

- `GET /api/quizzes`：只列出已發布問卷。參數為 keyword、startDate、endDate、page（從 0 開始）、size（1～100，預設 10）；日期使用 YYYY-MM-DD。日期條件限制問卷開始日不早於 startDate、結束日不晚於 endDate。以編號倒序排列。
- `GET /api/quizzes/{id}`：取得已發布問卷、依序排列的題目及選項；草稿或不存在的問卷回傳 404。
- `GET /api/quizzes/{id}/statistics`：取得進行中或已結束問卷的作答數、選項統計及文字回答；尚未開始回傳 409。不提供填答者姓名、手機與 Email。

回應使用 success、message、data 包裝；參數錯誤回傳 400，資料庫無法連線回傳 503。文字回答會出現在公開統計，請勿在題目中要求填寫敏感資訊。

`entity` 將 Java 欄位對應到資料表；`repository` 使用 JPA 查詢；`QuizQueryService` 處理發布狀態、時間規則與資料組合；`QuizQueryController` 接收 HTTP 請求並回傳 DTO。DTO 讓資料庫內部欄位與個人資料不直接暴露給前端。

## 管理登入與寫入 API

本機已透過 `python database/setup-admin.py` 產生隨機管理金鑰，存於不提交、不打包的 `.local/admin.properties`。登入時輸入 `survey.admin.key=` 後方的完整值；不是 MySQL 密碼。工具重跑不會覆寫金鑰。遺失時可由本機管理者更換此設定並重新啟動後端。

- `GET /api/admin/session`：檢查管理員工作階段。
- `POST /api/admin/session`：JSON `{ "key": "本機管理金鑰" }`，登入後使用 HttpOnly、SameSite=Strict Cookie，閒置 30 分鐘到期。
- `DELETE /api/admin/session`：登出。
- `GET /api/admin/quizzes`、`GET /api/admin/quizzes/{id}`：登入後查詢所有問卷，包含草稿。
- `POST /api/admin/quizzes`：同一筆交易新增問卷、題目與選項，成功回傳 201。可直接儲存並發布。
- `PUT /api/admin/quizzes/{id}`：完整替換可編輯問卷及題目選項。已發布且開始、已結束或有作答時禁止編輯；已發布不可改回草稿。
- `POST /api/admin/quizzes/{id}/publish`：JSON `{ "version": 目前版本號 }`，發布既有草稿。
- `POST /api/quizzes/{id}/submissions`：正式作答，成功回傳 201 與作答編號；公開使用者不需管理登入。

所有 POST／PUT／DELETE 請求必須帶 `X-Survey-Request: 1`；跨站來源會被拒絕，未登入管理 API 回傳 401。此設定供本機開發使用，後端綁定 127.0.0.1；部署時需改用正式身分驗證、HTTPS 與對應來源設定。

儲存 JSON：title、description、startDate、endDate、published、version（新增可為 null）、questions。每題包含 title、type（SINGLE／MULTIPLE／TEXT）、required、options（選項文字陣列）。至少一題，最多 100 題；選擇題需 2～20 個不重複選項。文字題 options 必須空陣列。編輯時題目與選項編號會重新產生，因此舊填寫草稿會依版本失效。

作答 JSON：version、name、phone、email、age（可 null）、answers。每個答案包含 questionId，以及 optionIds（單選一個、複選多個）或 text（文字題）。後端驗證格式、日期、必填、重複題目、重複選項與選項歸屬；同一份問卷的 Email 去空白並轉小寫後不得重複。整份作答與明細一起成功或一起回復，不會留下半份作答。

## 刪除與私人作答紀錄 API

- `GET /api/admin/quizzes/{id}/submissions/export?keyword=&includeIdentity=false`：下載作答 CSV，僅允許管理員，且問卷必須為進行中或已結束。`keyword` 與作答列表相同，依姓名或 Email 作文字搜尋，最長 254 字；`includeIdentity=true` 才包含姓名、手機、Email 與年齡。預設包含作答編號、填寫時間與所有問題的回答。
- CSV 使用 UTF-8 BOM、完整引號跳脫及公式開頭保護，回應 `Cache-Control: no-store`。同一 REPEATABLE_READ 唯讀交易產生全部篩選結果，最多 5,000 筆；超量或內容過大時明確拒絕，讓使用者縮小搜尋，不輸出截斷檔案。一般會員與未登入者均不能使用此 API。
- 問卷範本 JSON 匯入／匯出由 Angular 處理；匯入最後仍走既有新增問卷 API，重新驗證所有欄位、日期與題目，以新 ID 建立草稿，無需修改資料表，也不帶入原作答。

- `DELETE /api/admin/quizzes`：批次刪除，JSON `{ "quizzes": [{ "id": 1, "version": 0 }] }`，最多 100 份且編號不可重複。依編號順序鎖定並驗證所有問卷後，一起刪除題目、選項與主檔；任一筆無效，整批保留。成功回傳 `data.deletedIds`。
- `DELETE /api/admin/quizzes/{id}?version=0`：刪除單一問卷，與批次相同規則。
- `GET /api/admin/quizzes/{quizId}/submissions?keyword=&page=0&size=10`：管理員作答列表，依作答編號倒序。keyword 搜尋姓名或 Email、不分大小寫，百分比與底線按文字搜尋；page 從 0 開始，size 為 1～100。列表只回傳 id、name、email、submittedAt，不回傳手機、年齡或答案。
- `GET /api/admin/quizzes/{quizId}/submissions/{submissionId}`：管理員唯讀作答詳情。回傳 id、surveyId、respondent（姓名、手機、Email、可空年齡）、answers、submittedAt。answers 以題目編號為鍵；單選為選項編號、複選為分號連接的選項編號、文字題為文字。未回答的選填題不建立答案。

刪除限未發布或已發布但尚未開始、且沒有任何作答的問卷；已開始、已結束、已有作答或版本過期回傳 409，不存在回傳 404。刪除與編輯、發布及送出作答共用同一把問卷主檔鎖，避免競爭。

所有私人作答端點都受管理登入保護，未登入回傳 401，回應使用 `Cache-Control: no-store`；只有已發布且已開始的問卷能查看紀錄。詳情同時比對問卷與作答編號，跨問卷查詢回傳 404。公開統計仍不回傳個人基本資料。

## 五份中文問卷

`database/sample-surveys.json` 包含前端學習、員工旅遊、年度活動、網站體驗及團隊協作五份問卷，每份六題，合計 30 題（單選、複選與選填文字）。在 backend 目錄執行 `python database/seed-sample-surveys.py`，會經正式管理 API 建立並發布，開始日為台北今天、截止為 30～58 天後，不會產生虛構填答紀錄。同名問卷已存在時保留原資料，不覆寫或重複新增。

如需保留測試作答供操作圖表與詳情，在 backend 目錄執行 `python database/seed-sample-responses.py`。工具會先核對五份既有問卷仍開放，再經正式作答 API 各新增 12 筆，共 60 筆。姓名標示「測試填答者（虛構）」、Email 使用固定的 `dq-sample-q編號-序號@example.com`、手機為虛構測試值、文字回答前綴為 `[測試資料]`。單選有不同票數，複選每人 1～3 項，部分選填文字與年齡留空；這些資料會保留並納入統計。重跑會略過同一批已存在的測試 Email，保留其他作答；結果編號存於 `.local/sample-responses-result.json`。

實際管理流程驗證：在 DQ 目錄執行 `node scripts/mysql-admin-e2e.mjs`（需 Playwright 或 PLAYWRIGHT_MODULE），檢查作答分頁、搜尋、唯讀詳情、登入保護、批次刪除與失敗回復。測試使用隨機標記的臨時問卷及回答，結束後僅清除該次資料，保留五份中文問卷與使用者資料。

實際 MySQL 瀏覽器驗證：在 DQ 目錄執行 `node scripts/mysql-write-e2e.mjs`（需 Playwright 或 PLAYWRIGHT_MODULE），使用隨機標記的虛構資料，結束後僅清除該次測試紀錄。

啟動：在 backend 目錄執行 `./gradlew.bat bootRun --console=plain`，保持終端機開啟；看到 Started BackendApplication 即代表啟動完成。預設連接埠為 8080。

## 會員擴充（附加功能）

對照學姊 PDF 第 2–3、21、26–30 頁新增註冊、登入、資料修改及個人歷史。`database/04-member-account.sql` 建立 `member_account`；`migrate-members-workbench.py` 透過既有 Workbench 管理連線，只在必要時新增 `quiz_submission.member_id` 可空欄位、索引與外鍵，不修改任何舊問卷、作答或答案。資料表已在本機遷移，原五份問卷及 60 筆作答保留。

- `POST /api/member/register`：姓名、email、手機、password 註冊並登入；角色固定 MEMBER，不能從 JSON 指定管理員。
- `POST /api/member/session`：信箱密碼登入；`GET` 同路徑查詢登入狀態，`DELETE` 登出。
- `GET /api/member/profile`、`PUT /api/member/profile`：讀取／更新自己的姓名及手機。更新需 version；變更密碼需 currentPassword、newPassword。Email 不可修改。
- `GET /api/member/submissions?keyword=&page=0&size=10`：只列目前會員 ID 的作答，依問卷標題搜尋及作答編號倒序分頁。
- `GET /api/member/submissions/{id}`：核對會員擁有者後回傳問卷及自己的作答，不屬於自己的編號回傳 404。
- `POST /api/admin/account`：已登入管理員才可設定新的管理員帳號。
- `POST /api/admin/session/password`：管理員信箱密碼登入；保留原管理金鑰登入供既有設定工具及第一次設定使用。

密碼使用 Spring Security Crypto 的 BCrypt 雜湊，不回傳密碼或雜湊。密碼 8–64 字、UTF-8 最多 72 bytes；改密碼會遞增登入版本，使其他舊工作階段失效。登入採 HttpOnly、SameSite=Strict Cookie，閒置 30 分鐘到期。

會員送出作答時會附 memberId 表示預期身分，後端必須與工作階段相符；逾時回傳 401、切換帳號回傳 409，不會默默轉成匿名作答。Angular 保留草稿，提供重新登入並返回確認頁的連結。訪客仍可填答，既有匿名作答不會因為 Email 相同而自動歸入新會員。

會員實際驗證：DQ 目錄執行 `node scripts/member-e2e.mjs`，測試後只清除該次獨立帳號與問卷。PDF 對照與目前優先順序見 `../DQ/docs/requirements-comparison.md`。
