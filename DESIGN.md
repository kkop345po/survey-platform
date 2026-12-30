---
name: 問卷平台
description: 繁體中文問卷設計、填答與作答管理工具
colors:
  primary: "#315c78"
  primary-hover: "#23445b"
  background: "#f3f5f5"
  surface: "#ffffff"
  text: "#203541"
  secondary: "#596c76"
  border: "#d3dfe3"
typography:
  body:
    fontFamily: "Survey TC, Microsoft JhengHei, PingFang TC, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
  heading:
    fontFamily: "Noto Serif TC, PMingLiU, Songti TC, serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 1.35
rounded:
  control: "12px"
  card: "18px"
spacing:
  small: "8px"
  medium: "16px"
  group: "24px"
  section: "32px"
---

## Overview

使用者在此完成問卷管理與填答，屬於工具型操作介面。使用者已選定編輯排版風格：米白／黑／磚紅、大標題與分隔線、有雜誌感。以最新選擇取代先前中性紫色方向，以問卷內容與真實統計為主角。保留「問卷平台」名稱、勾選標記及題目順序。

## Colors

中性表面及三層文字角色；磚紅只用於主要操作、選取及圖表重點。綠／黃／紅只表達狀態。禁止裝飾漸層、發光及大面積彩色底。圖表依真實資料強調主要選項，不改動數值。

## Typography

根節點使用 `lang="zh-Hant"`，中文採 `line-break: strict`。使用本機正常／粗體繁體中文字面，不假稱已載入不存在的字型。標題採繁體中文明體／宋體系統字型，桌面 48px、手機 32px，標題使用粗體；內文維持可讀的繁體中文黑體。不使用斜體、廣泛字距或標語式標題。統計數字不補零，編號及題號可以保留識別格式。

## Layout

4px 基準，主要間距 8／16／24／32px。桌面工作區最大 1440px，閱讀頁最大 960px。頁邊距桌面 32px、平板 24px、手機 16px。於 1440／1024／768／390／320px 檢查。寬表格在獨立可聚焦區域橫向捲動，整頁不可水平溢出。

## Elevation & Depth

以安靜邊框分組；陰影僅用於浮層或輕微深度，不用彩色陰影。不得加入與工作任務無關的生成圖或假成效數字。

## Shapes

按鈕圓角 12px、輸入框 10px、卡片 18px，保留既有語意 SVG，線條一致。可操作觸控目標維持約 40–48px，不能為了壓縮版面而縮成難點選的文字。

## Components

原始碼以 `DQ/src/styles/_layout-system.scss` 及既有元件為準。按鈕用於操作、連結用於導覽。表單保留 inline errors；失敗時提供可聚焦摘要與欄位連結，不清除使用者輸入。通知可由螢幕閱讀器讀取，焦點清楚可見。持續保留 loading、empty、error、disabled 與成功狀態。

## Do's and Don'ts

沿用 Angular 19、SCSS 與現有 Material 日期元件。先閱讀本文件，再做局部修整；不套用別的 React UI 框架。尊重 reduced-motion。保留資料與權限。根據實際畫面及測試驗證，不因安裝 skills 就宣稱自動改善或完整合規。

數字採 Bahnschrift，備援 Cascadia Code／Consolas，使用等高數字與等寬數字設定，避免 Georgia 舊式數字高低不齊。編輯排版以明體標題、黑體內文、無襯線數字建立三層資訊層次；區塊優先用留白，不重複堆疊邊框。表格仍保留辨識資料列所需的細線。

前台列表參考學姊版 PDF 第 22 頁的搜尋置頂、狀態欄與表格掃讀；填寫頁參考規格第 7 頁的問卷資訊→基本資料→題目順序。桌面前台以左標題、右側真實數據形成雙欄開場，搜尋採淺底功能區；1100px 以下回到單欄。Pinterest 搜尋頁目前受登入視窗阻擋，未將未讀取的 Pin 宣稱為實際參考。

最新參考圖方向：原創問卷插畫、圖文錯位、柔和圓角（卡片18px、按鈕12px、狀態篩選膠囊形）；標題與題名加粗，說明維持正常字重。保留米白／磚紅，插畫不代表問卷資料，不引入外站照片。

學姊版逐頁對照見 DQ/docs/senior-ui-review.md。題目編輯於1200px以上採左右工作區，手機單欄；作用中頁籤使用磚紅反白，並保留可見文字名稱。

會員頁參考學姊版第2、21、30頁：登入／註冊／修改資料共用原創會員插畫；桌面左右分欄，767px以下改單欄小插畫；標籤粗體、說明正常字重，保留原有表單驗證、密碼顯示及會員權限。

最新使用者要求與學姊版拉開色調：改採霧藍／深海藍／暖灰白，取代前述米白磚紅；版面、插畫、圓角及權限流程保留。主色 #315c78、深色 #23445b、背景 #f3f5f5、文字 #203541。

霧藍全面檢查：清理選項底色、資訊提示、圖表備用與空資料顏色，以及舊版表單殘留。狀態語意配色保留；詳細驗證見 DQ/docs/mist-theme-verification.md。

可用性調整詳見 docs/usability-review.md：手機問卷卡片、即時結果提示、填答進度、會員欄位錯誤摘要；已填寫會員問卷用灰底與 disabled 操作，不提供填寫連結，統計仍開放。
