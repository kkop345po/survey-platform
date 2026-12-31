# UI/UX 參考與本輪改動

參考：[Whoops UI/UX 學習地圖](https://whoops.tw/free-uiux-learning-resources/)、[SurveyFlow 問卷大廳](https://survey-flow.pages.dev/lobby)。已閱讀前者完整內文並檢視後者的列表、登入、註冊與公開填答頁；沒有登入對方、送出作答或複製圖片／程式碼。

| 要改善的問題 | 套用方式 | 驗證 |
| --- | --- | --- |
| 手機表格的操作藏在橫向捲動區 | 手機改成原生 article 卡片，直接列出狀態、期間、填寫／統計操作 | 320／390px 與操作目標測試 |
| 搜尋後不易理解結果 | 即時結果數、清除條件與可恢復的空白狀態 | 17 項 usability 測試 |
| 長問卷缺乏進度感 | 題目完成數與原生 progress，不把基本資料混算成題數 | 答題後進度更新、錯誤後保留答案 |
| 登入／註冊錯誤需要自行猜欄位 | inline errors、aria-invalid、可聚焦摘要、欄位連結、顯示密碼按鈕不觸發提交 | 鍵盤焦點與無 API 寫入測試 |
| 開發設定干擾一般使用者 | 正式建置隱藏資料來源設定，開發版收合在 details | 保留原有資料來源切換，無變更 API 權限 |
| 會員已填過仍可點入 | 私人批次 participation 查詢，已填寫列灰底、原生 disabled 按鈕、不產生 fill link；直接網址也擋住 | 空白庫完整流程 28 項、後端 53 項、前端 54 項 |

維持霧藍色調、明體標題、圓角與原創插畫。參考網站額外要求的身分證、地址等資料未加入本專案。沒有為了套用工具而改用 Angular 22、React 或重做已驗證的表單架構。

已驗證本機流程與自動化；尚未招募目標使用者做可用性研究，也未宣稱完整 WCAG 認證。可再請填答者、管理者與手機使用者分別完成找問卷／送出／返回修改／發布／查紀錄任務，記錄卡點後迭代。

歷史固定 84 筆作答的測試斷言已移除；使用者新增自己的會員與作答是正常使用，不應為了讓測試通過而刪除或重設資料。

## 探索與填答操作精修

- 桌面「填寫與統計」欄增加明確的開始填寫按鈕，保留已填寫灰底、停用及統計入口。
- 關鍵字、開始／結束日期、狀態以條件標籤呈現，可逐一移除；移除後將焦點放回搜尋欄，避免焦點落到文件外。
- 保留即時搜尋。移除未經量測的「題數＋1 分鐘」推估，不誤導填答時間。
- 手機概要緊湊呈現；填寫／確認步驟在 320px 維持三個等寬欄位。長標題與長選項正常換行。
- 選項顯示「已選取」，配合原生勾選控制及霧藍底色；不以顏色作為唯一狀態提示。
- 公開填答流程移除資料庫技術名稱；統計文字回覆使用淺色圓角表面取代左側裝飾線。

### 程式介面檢查位置

- `DQ/src/app/pages/survey-list/survey-list.component.html:5`：條件群組及可辨識的移除按鈕。
- `DQ/src/app/pages/survey-list/survey-list.component.html:22`：導覽使用原生連結，圖示 aria-hidden、填寫目的可辨識。
- `DQ/src/app/pages/survey-list/survey-list.component.scss:5`：條件操作至少 44px，長文字可換行。
- `DQ/src/app/pages/survey-fill/survey-fill.component.html:6`、`DQ/src/app/pages/survey-confirm/survey-confirm.component.html:4`：aria-current 暴露目前步驟。
- `DQ/src/app/pages/survey-fill/survey-fill.component.html:21`：可點選整列 label，原生 radio／checkbox 保留鍵盤行為。
- `DQ/src/app/pages/survey-results/survey-results.component.html:12`：圓餅／長條圖切換提供 aria-pressed。
- `DQ/src/styles.scss:177`：選項焦點外框；手機表單按鈕未以 CSS 顛倒 DOM 順序。

本輪檢查範圍為改動的探索、填寫、確認及統計介面。既有篩選尚未同步至網址，屬後續導覽改善；未將程式碼檢查宣稱為完整 WCAG 認證。上方導覽圖示與主標題的光學位置差異為既有圖示內距，不為追求機械對齊而改動已確認的品牌。

### 本輪實際驗證

- `discovery-ux-e2e.mjs`：22 項（操作入口、條件移除與焦點、1024／768／390／320px、長文字、單列步驟、鍵盤選項）。
- `usability-e2e.mjs`：17 項（表單錯誤、資料保留、手機與密碼顯示）。
- `frontend-e2e.mjs`：45 項（瀏覽器示範環境建立／編輯／發布／填寫／確認／統計）。日曆關閉改以開場動畫完成後的 Escape 操作驗證，避免測試誤點浮層中央的日曆本體。
- `layout-review.mjs`：94 項（1440／1024／768／390／320px，包含管理、紀錄及統計）。此腳本僅讀取既有開發資料，需本機測試前置設定。
- Angular production build 成功。瀏覽器寫入只發生在獨立 context 的 demo 儲存，不修改 MySQL 資料；本輪沒有部署上線或把 CI 佇列當作測試通過。

探索元件原先未掛載的舊版樣式已改為本輪使用的局部樣式，避免重新啟用過去的字型／顏色設定。測試截圖、log 與瀏覽器示範資料不提交公開倉庫。

## 管理、會員與共用互動回饋

- 管理列表在600px以下改成卡片；保留不可刪除狀態與原因，顯示選取數、取消選取，優先列出編輯／檢視操作。
- 題目編輯沿用原本三步驟，清楚提示目前步驟與暫存；新增／編輯聚焦題目，完成或取消回到新增按鈕，錯誤可聚焦摘要並連回欄位。
- 會員資料按基本資料與選填密碼分組；錯誤提示附在欄位旁，取消可恢復。填寫紀錄在手機改卡片，保留搜尋與空結果恢復。
- 共用按鈕維持霧藍、12px圓角；hover加強邊框與陰影、active微幅回壓，disabled不浮起，鍵盤保留外框，reduced-motion取消移動。Material日曆保留原生互動。
- 統計改為「選項次數／本題全部選取次數」；畫面依使用者要求不顯示公式說明，CSV使用同一計算函式。
- 新註冊／新密碼拒絕中文與全形，錯誤時保留輸入以便修正；既有密碼不變更。

### 實際程式檢查位置

- `DQ/src/styles/_interactions.scss:3`：集中互動陰影與動畫，明列transition屬性。
- `DQ/src/styles/_interactions.scss:26`：尊重reduced-motion。
- `DQ/src/app/pages/admin-list/admin-list.component.html`：原生checkbox、可見刪除原因、手機操作與桌面共用同一actions範本。
- `DQ/src/app/pages/survey-editor/survey-editor.component.ts:30`：渲染後焦點返回；對應瀏覽器鍵盤測試。
- `DQ/src/app/pages/member/member-profile.component.html:3`：目前會員頁導覽、aria-busy、可聚焦錯誤摘要。
- `DQ/src/app/pages/member/member-quizzes.component.ts`：公開／連結發布、草稿、分享fallback、loading／error／empty及行動版。

本輪後端58項、前端57項單元測試；瀏覽器示範流程45項、會員與管理介面31項（會員API使用明確的虛構攔截回應）、可用性19項、按鈕互動6項、真實MySQL會員自建21項、唯讀選項比例比對7項通過。新功能測試只清理當次建立的隨機標記紀錄。舊題目邏輯單元測試改成實際ComponentFixture，以提供新增的ElementRef與渲染環境；沒有刪除原有草稿安全測試。

驗證期間曾發現公開統計路由誤掛會員resolver，回歸後已限制每個路由只執行對應resolver；公開、管理與私人統計分別使用各自授權端點。這是本機建置與測試結果，不代表已公開部署，也不宣稱完整WCAG認證。

## 提前關閉與可見密碼控制

- `DQ/src/app/pages/member/member-auth.component.html:9`：顯示／隱藏按鈕置於輸入框右側，原生button不提交表單，aria-pressed與aria-controls對應密碼欄位。
- `DQ/src/app/pages/member/member-profile.component.html:8`：目前／新／確認密碼各自切換，不會一併暴露其他欄位。
- `DQ/src/styles.scss:202`：flex與min-width:0避免窄螢幕溢出；按鈕高度48px，保留鍵盤外框與既有互動回饋。
- `DQ/src/app/pages/member/member-quizzes.component.ts:23`：提前關閉先以原生對話框確認、忙碌時停用；成功後列為已結束、停止填寫，保留統計入口與日期。
- `backend/src/main/java/com/example/survey/service/MemberQuizService.java:26`：作者權限、版本與主檔鎖；不以更改原結束日期冒充提前關閉。

本輪後端60項、密碼顯示16項、真實MySQL會員問卷流程30項、既有可用性19項通過。驗證1440／768／390／320px、鍵盤切換、取消關閉、已開啟確認頁晚送出、重載與答案保留。正式前端建置通過；既有資料增量新增closed_at，未替使用者關閉任何問卷。測試只關閉當次建立的臨時問卷並清理之。檢查為改動範圍，非完整WCAG認證。
