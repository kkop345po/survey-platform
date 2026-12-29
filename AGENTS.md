# 問卷平台：Codex 工作規則

開始修改前讀取 `README.md`、`DESIGN.md`、`SECURITY.md`，並檢查 Git 狀態。使用繁體中文回覆。

## 設計 skills

- 個人 Codex 已安裝 `ui-ux-pro-max`、`impeccable`、`web-design-guidelines`，位置為 `~/.codex/skills/`。使用前讀取對應 SKILL.md；不要只依名稱猜測功能。
- 設計決策或 Angular UI 疑問：使用 UI UX Pro Max 的本機查詢，明確指定 Angular；查詢結果是建議，保留本專案 Angular 19 與現有工作流程，不能因新版 stack 建議而直接重寫表單。
- 視覺修整、文件化：Impeccable；若要啟動其額外引擎，先遵守它自己的設定及資料分享選擇，不得自行同意傳送專案資料。
- 介面修改後：依 Vercel Web Design Guidelines 的 bundled references/command.md 檢查，列出實際 file:line，不宣稱已通過完整 WCAG 認證。
- 沿用既有 unslop 設計方向及 CREDITS.md。不為展示 skills 而反覆重做已確認的視覺。
- 本專案沒有 shadcn/ui 或 Google Stitch。沒有相關素材／需求時，不安裝 React 套件、不套用 shadcn 設定，也不宣稱已從 Stitch 匯入設計。

## 保護資料及交付

- 不清空或重建 MySQL，不修改既有作答來製作畫面。測試只建立可辨識的臨時資料，且只清理該次建立的紀錄。
- `.local`、帳密、管理金鑰、資料庫備份、會員及作答 CSV 不得上傳 GitHub。
- UI 保持既有 API、發布限制、會員權限、草稿隔離、匯入匯出行為。
- 依變更執行適當測試；UI 需檢查鍵盤焦點、長文字與手機版。指令及測試前置條件見 README。
- 不將測試、編譯、部署混為一談；回報實際執行結果及尚未執行項目。
