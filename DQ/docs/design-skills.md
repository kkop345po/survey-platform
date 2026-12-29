# Threads 設計 skills 套用紀錄

來源：[this.web 的 Threads 串文](https://www.threads.com/@this.web/post/DWn-cO5Emej)。已讀取作者列出的五項工具及補充說明；以工具目前的官方版本為準，不沿用貼文中的固定功能數量。

| 工具 | 此次處理 |
| --- | --- |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 安裝至 Codex 個人 skills；使用本機 UX 與 Angular 查詢，採用錯誤摘要、保留輸入等建議 |
| [Impeccable](https://github.com/pbakaus/impeccable) | 已安裝；尚未啟動額外引擎，不宣稱完成其完整工作流程，也未同意分享專案資料 |
| [Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) | 已安裝並讀取目前隨附規則，檢查填答表單的焦點、標籤及 Email 輸入 |
| [shadcn Skill](https://ui.shadcn.com/docs/skills) | 本專案沒有 shadcn/ui，不引入 React 或額外套件 |
| [Stitch skills](https://github.com/google-labs-code/stitch-skills) | 目前沒有 Stitch 原型；直接以現有程式建立 DESIGN.md，未宣稱從 Stitch 擷取 |

## 已落地

- 根目錄 `AGENTS.md`：定義後續 Codex 的 skills 使用時機、Angular 19 限制、資料保護與交付驗證。
- 根目錄 `DESIGN.md`：記錄既有配色、字型、間距、元件及響應式規範，避免每次對話重新挑風格。
- 填答頁：驗證失敗時將焦點移到錯誤摘要，列出可導向錯誤欄位／問題的連結。連結不會因 Angular base href 而離開問卷。
- Email 輸入：停用拼字檢查及自動大寫，提供 email 鍵盤提示。
- 保留 inline errors、原填寫內容與既有送出前確認流程。不更換表單架構，不更動資料庫。

這三個 skills 已安裝在個人 `~/.codex/skills/`，下輪對話起可被 Codex 發現；不是在網站中加入 AI 套件。個人 skills 檔案不會上傳公開倉庫。

本次使用官方 skill-installer 下載 skill 文件，沒有執行貼文中未知的安裝指令。查詢只使用泛用設計詞，不包含帳密、會員或作答內容。

驗證：前端瀏覽器 45 項（包含錯誤摘要焦點及欄位連結）、Angular 單元測試 51 項通過，正式編譯成功。既有 11 份問卷、84 筆作答保留。這是本次實際驗證範圍，不代表完整 WCAG 認證或 Impeccable 引擎審查。
