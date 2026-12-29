-- 範本：在 Workbench 中自行填入密碼，再選取 SQL 執行。
-- 不要將填好真實密碼的版本存入專案或貼到聊天中。
-- 若帳號已存在，CREATE USER 會報錯；請不要因此刪除帳號或資料庫。
CREATE USER 'survey_app'@'localhost'
  IDENTIFIED BY '請在Workbench中替換成你自己的密碼';

-- 應用程式僅能操作 survey_db 裡的資料，不可建表、刪表或管理其他帳號。
GRANT SELECT, INSERT, UPDATE, DELETE
  ON survey_db.* TO 'survey_app'@'localhost';

SHOW GRANTS FOR 'survey_app'@'localhost';
