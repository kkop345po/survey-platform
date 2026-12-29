-- 請在 MySQL Workbench 中使用 root 執行。
-- 這個檔案不會由 Spring Boot 自動執行。
-- 只建立問卷專用資料庫，不刪除任何資料，也還不建立問卷資料表。
CREATE DATABASE IF NOT EXISTS survey_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

-- 確認資料庫已存在。
SHOW DATABASES LIKE 'survey_db';
