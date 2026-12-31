# 部署與資料表版本

目前沒有主機／網域，尚未公開上線。預設交付路徑是單台 Linux VPS，以 Caddy 提供同網域前端與 `/api`，Spring Boot 及 MySQL 只在容器網路內通訊。

## 一個指令啟動全新環境

先安裝 Docker Desktop（Windows，Linux containers）或 Docker Engine + Compose（Linux）。在倉庫根目錄執行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File deploy/start.ps1
```

Linux：`sh deploy/start.sh`。Linux 初始化使用 openssl，需可執行。工具只建立缺少的隨機秘密，不覆寫現有值，再執行 `docker compose up --build -d`。開啟 http://localhost:8088；以 `.local/container-secrets/survey.admin.key` 登入管理工作台。不要分享該檔案。

這會建立獨立 Docker named volume，不會連到或匯入電腦既有的 MySQL。新環境沒有問卷與會員是正常的。不要把既有 MySQL datadir 直接掛載到本設定。

```sh
docker compose ps
docker compose logs --tail=80 backend
curl http://localhost:8088/api/health/database
docker compose down
```

down 只停止服務，保留 volume。**不要使用 down -v、刪除 volume、重新產生既有秘密或將資料庫連接埠公開。** 自動初始化帳號只在空 volume 首次執行，秘密變更不會自動更新 MySQL 帳號，輪替必須另行規劃。

## 公開 HTTPS

1. 取得 Linux VPS 與網域，在 DNS 建立指向該主機的紀錄；主機防火牆僅開放必要 SSH、80、443。
2. 將 `deploy/production.env.example` 複製為根目錄 `.env`，將 `survey.example.com` 改成自己的網址。此檔被 Git 忽略。
3. 確認 `SURVEY_SITE_ADDRESS` 為真實網域、`SURVEY_ALLOWED_ORIGINS=https://該網域`、`SURVEY_COOKIE_SECURE=true`、公開綁定 `0.0.0.0` 與主機 80／443。
4. 先另接真實 SMTP：`SURVEY_MAIL_MODE=smtp`、`SURVEY_MAIL_HOST`、`SURVEY_MAIL_PORT`、`SURVEY_MAIL_FROM`、`SURVEY_MAIL_AUTH=true`、`SURVEY_MAIL_TLS=true` 及私人帳密。預設 Mailpit 只供本機，公開網址缺少上述設定會拒絕啟動；見 [Email 設定](email-accounts.md)。
5. 執行相同啟動指令。Caddy 在 DNS 及防火牆正確時申請並續期 HTTPS 憑證，憑證存於 caddy_data volume。錯誤網域不會自動變成有效 HTTPS。
6. 由外部瀏覽器確認 HTTPS、登入、重新整理、送出作答及統計；cookie 應有 HttpOnly、Secure、SameSite=Strict。未完成這一步，不算已上線驗收。

不要直接開放 backend 8080。Forwarded headers 只應由唯一可信的 Caddy 入口提供；Caddy 使用自己的來源鏈處理，勿另加接受任意用戶 X-Forwarded-For 的規則。

## 安全範圍

- CSRF：所有修改請求需 `X-Survey-Request: 1`；Origin 必須在明確白名單，Fetch Metadata cross-site 拒絕；不允許任意跨域 CORS。非瀏覽器請求可不帶 Origin，但仍須自訂標頭及權限。
- cookie：HttpOnly、Strict；容器正式設定預設 Secure，僅 Compose 的本機 HTTP 範例明確關閉。
- 頻率限制：正式容器啟用。同一來源位址的登入／註冊共用每分鐘 10 次；送出作答共用每 10 分鐘 30 次。超過回傳 429 與 Retry-After。讀取及既有權限不變。
- 目前是單實例、有限大小的記憶體限流；共用 NAT 使用者會共享配額，重新啟動會重設。多實例需改用共享 Redis 或入口限流，不宣稱為分散式防護。
- MySQL 應用帳號只有資料讀寫權限；Flyway 使用獨立、僅限同一 schema 的 migration 帳號。秘密為 Compose 檔案掛載，不進 image、Git 或公開環境範本。
- Compose 檔案型 secrets 不是主機磁碟加密；主機管理員及 Docker 管理者仍可讀取，需限制主機存取並做私人備份。

## Flyway 與既有資料

V1 建立問卷／題目／選項／作答資料表；V2 建立會員與可空作答關聯；V3 會員自建問卷；V4 提前關閉；V5 Email 驗證及信箱變更。新 Docker volume 自動執行，後續重啟以 history 驗證，不重建資料。

本機舊環境預設 `spring.flyway.enabled=false`，保留現有手動建表與最小權限帳號。**尚未對你的既有資料庫 baseline 或 migration。** `baseline-on-migrate=false`、`clean-disabled=true`，遇到已有表但無 history 的資料庫會停止，不默認略過版本。

接管既有資料庫前：

1. 停止寫入，做受控的私人 dump 並實際還原至另一個 MySQL 測試庫。
2. 核對該庫符合現有 03／04／05 SQL 的所有表、欄位、索引、外鍵與 constraints，不能只核對資料筆數。
3. 以另裝的 Flyway CLI 及僅留本機的設定檔，在還原測試庫執行 `flyway -configFiles=/private/flyway.conf -baselineVersion=2 baseline`。設定 user、password、url 與本專案 migration 路徑，勿將密碼放在命令列。
4. 再執行 migrate／validate、資料筆數與功能測試。只有測試還原庫通過，才排定正式維護時段接管。

勿對空資料庫 baseline 到 2，否則會略過建表；勿因啟動失敗改用 Hibernate create、開啟自動 baseline 或清空資料庫。

## 主機選擇

| 路徑 | 適合情況 | 需要負責的事情 |
| --- | --- | --- |
| Linux VPS + 本專案 Compose | 第一版公開、需要單一網址與較少跨站設定 | 系統更新、磁碟、備份、監控、憑證與容量 |
| DigitalOcean 等 VM + 代管 MySQL | 希望資料庫維護較少 | 費用較高，調整 JDBC／TLS／網路白名單與 migration 帳號 |
| Render Docker + 私有 MySQL persistent disk | 希望平台管理應用部署 | MySQL 仍是自管容器，持久磁碟有額外費用與單實例限制 |
| Cloudflare Pages + 其他主機 API／MySQL | 靜態前端流量較高，已有 API 維運能力 | 必須另外做同來源 `/api` proxy、cookie、入口來源防護與部署設定；本次未假裝 Pages 可直接執行 Spring Boot |

參考：[Docker Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets/)、[Spring Boot Flyway](https://docs.spring.io/spring-boot/4.0/how-to/data-initialization.html)、[DigitalOcean MySQL](https://docs.digitalocean.com/products/databases/mysql/)、[Render persistent disks](https://render.com/docs/disks)。費用、區域與配額請以購買當下官方資料確認，本次沒有購買服務或建立公開主機。

## 備份

MySQL volume、`.local/container-secrets` 與 Caddy volume 需分別做私人備份並驗證還原。不要把它們放 GitHub。開發資料不會自動搬上線；是否轉移既有問卷、會員、作答及個資告知，需在另一步確認後進行。

本輪已完成與仍待外部資源的驗證範圍見 [部署驗證紀錄](deployment-verification.md)。容器 runtime 測試以 GitHub Actions 實際結果為準，不將本機原生程序測試冒稱 Docker 容器測試。
