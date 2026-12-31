# Email 與會員問卷驗證紀錄

這一輪使用獨立 H2、瀏覽器示範資料與有隨機標記的 MySQL 臨時資料。未清空或重建既有資料庫；驗證前先做私人備份，新增欄位／資料表前後比對原有七張表的筆數一致。完整測試結束只移除當次建立的會員、問卷、作答與本機驗證信，並再次比對既有筆數一致。

## 實際結果

| 檢查 | 結果 |
| --- | --- |
| Spring Boot 完整測試與 bootJar | 68 項測試通過，建置成功 |
| Angular 單元測試 | 59 項通過 |
| Angular production build | 成功 |
| 本機 SMTP、驗證／換信箱、問卷副本、記住帳號 | 42 項通過 |
| 會員問卷／專屬連結／提前關閉回歸 | 30 項通過 |
| 會員註冊／密碼／作答紀錄／管理員帳號回歸 | 23 項通過 |
| 顯示／隱藏密碼與鍵盤操作 | 16 項通過 |
| 錯誤提示、輸入保留、手機操作 | 19 項通過 |
| 示範資料完整問卷主要流程 | 45 項通過 |
| Compose YAML | 語法解析成功；沒有可用 Docker，未啟動容器 |

新增 Email 後端測試涵蓋錯碼次數、過期、重寄間隔、重放拒絕、換信箱密碼／重複帳號驗證及寄信失敗回滾。瀏覽器測試使用真正的本機 SMTP 信件取碼，不從後端回傳或資料庫明碼取得；也驗證換信箱後舊裝置失效、原作答 Email 快照不變、會員 ID 與所有權保留、私人問卷作答詳情可讀。

副本檢查確認草稿未公開、題目及選項重新建立、分享權杖不同、不複製作答。登入檢查確認預設未勾選且空白、勾選成功登入才保存 Email、不存密碼、取消勾選後移除。

1440／768／390／320px 檢查會員資料與我的問卷；登入與密碼控制另含手機版檢查。使用有長名稱及 Email 的臨時會員，等待實際表單／問卷載入再檢查水平溢出。測試截圖與信箱內容僅保留本機，不納入 Git。

Angular Edge 測試共59項成功且程序結束碼0；測試伺服器關閉後的瀏覽器斷線訊息屬既有測試工具關閉通知，不計為測試案例失敗。真實 MySQL 測試重新打包時曾覆寫正在執行的 JAR，已改用獨立執行副本，重新完成完整流程；沒有因此重建或修改既有資料。

## 介面規範核對位置

- `DQ/src/app/pages/member/member-email.component.ts:17`：新信箱 label、email 輸入型別、格式錯誤與 aria-invalid。
- `DQ/src/app/pages/member/member-email.component.ts:18`：目前密碼與獨立顯示按鈕、aria-controls／pressed。
- `DQ/src/app/pages/member/member-email.component.ts:25`：文字型驗證碼保留前導零，數字鍵盤、one-time-code 與欄位提示。
- `DQ/src/app/pages/member/member-email.component.ts:41`：失敗後焦點移到錯誤提示，保留非秘密輸入。
- `DQ/src/app/pages/member/member-auth.component.html:7` 與 `:9`：登入欄位取得焦點後可輸入，仍支援貼上及自行選擇密碼管理器。
- `DQ/src/app/pages/member/member-auth.component.html:11`：checkbox 由完整文字標籤包住，明確說明只保存 Email。
- `DQ/src/app/pages/member/member-profile.component.ts:7`：會員表單與信箱設定同欄堆疊，min-width 避免長文字撐開。
- `DQ/src/app/pages/member/member-quizzes.component.ts:12`：副本採導覽連結，與其他卡片動作同樣支援鍵盤與手機單欄。

沿用現有霧藍配色、圓角、全站焦點樣式及減少動態效果設定。這是程式及實際操作核對，不宣稱完整 WCAG 認證。

## 尚未執行

未接真實 SMTP、未寄外部信件、未公開部署、未實際執行 Docker Compose 或確認本次遠端 GitHub Actions 結果。CI 已補上五版 migration 及本機收信驗證步驟，執行結果仍須以實際 CI 為準。
