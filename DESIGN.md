---
name: 問卷平台
description: 繁體中文問卷設計、填答與作答管理工具
colors:
  primary: "#6752b8"
  primary-hover: "#513d95"
  background: "#fafaf9"
  surface: "#ffffff"
  text: "#262626"
  secondary: "#666660"
  border: "#e4e4df"
typography:
  body:
    fontFamily: "Survey TC, Microsoft JhengHei, PingFang TC, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
  heading:
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.5
rounded:
  control: "8px"
  card: "12px"
spacing:
  small: "8px"
  medium: "16px"
  group: "24px"
  section: "32px"
---

## Overview

使用者在此完成問卷管理與填答，屬於工具型操作介面。性格為清楚、穩定、帶一點溫度。沿用已確認的 unslop 方向，以問卷內容與真實統計為主角。保留「問卷平台」名稱、勾選標記及題目順序。

## Colors

中性表面及三層文字角色；紫色只用於主要操作、選取及圖表重點。綠／黃／紅只表達狀態。禁止裝飾漸層、發光及大面積彩色底。圖表依真實資料強調主要選項，不改動數值。

## Typography

根節點使用 `lang="zh-Hant"`，中文採 `line-break: strict`。使用本機正常／粗體繁體中文字面，不假稱已載入不存在的字型。不使用斜體、廣泛字距或標語式標題。統計數字不補零，編號及題號可以保留識別格式。

## Layout

4px 基準，主要間距 8／16／24／32px。桌面工作區最大 1440px，閱讀頁最大 960px。頁邊距桌面 32px、平板 24px、手機 16px。於 1440／1024／768／390／320px 檢查。寬表格在獨立可聚焦區域橫向捲動，整頁不可水平溢出。

## Elevation & Depth

以安靜邊框分組；陰影僅用於浮層或輕微深度，不用彩色陰影。不得加入與工作任務無關的生成圖或假成效數字。

## Shapes

控制項圓角 8px、卡片 12px，保留既有語意 SVG，線條一致。可操作觸控目標維持約 40–48px，不能為了壓縮版面而縮成難點選的文字。

## Components

原始碼以 `DQ/src/styles/_layout-system.scss` 及既有元件為準。按鈕用於操作、連結用於導覽。表單保留 inline errors；失敗時提供可聚焦摘要與欄位連結，不清除使用者輸入。通知可由螢幕閱讀器讀取，焦點清楚可見。持續保留 loading、empty、error、disabled 與成功狀態。

## Do's and Don'ts

沿用 Angular 19、SCSS 與現有 Material 日期元件。先閱讀本文件，再做局部修整；不套用別的 React UI 框架。尊重 reduced-motion。保留資料與權限。根據實際畫面及測試驗證，不因安裝 skills 就宣稱自動改善或完整合規。
