
CREATE TABLE IF NOT EXISTS member_account (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) COLLATE utf8mb4_0900_as_cs NOT NULL,
  phone VARCHAR(10) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'MEMBER',
  auth_version BIGINT NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uk_member_email (email),
  CONSTRAINT chk_member_role CHECK (role IN ('MEMBER','ADMIN')),
  CONSTRAINT chk_member_name CHECK (CHAR_LENGTH(TRIM(name)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 下列步驟由 migrate-members-workbench.py 檢查欄位／索引／外鍵後執行，重跑不重複修改。
-- ALTER TABLE quiz_submission ADD COLUMN member_id BIGINT NULL AFTER quiz_id;
-- ALTER TABLE quiz_submission ADD INDEX idx_submission_member (member_id,id);
-- ALTER TABLE quiz_submission ADD CONSTRAINT fk_submission_member FOREIGN KEY(member_id) REFERENCES member_account(id) ON DELETE RESTRICT;

-- 管理連線執行；可重跑，只補齊會員作答的可空關聯，不更動既有回答。

SET @migration_sql = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='quiz_submission' AND column_name='member_id'),
  'SELECT ''member_id already exists'' AS migration',
  'ALTER TABLE quiz_submission ADD COLUMN member_id BIGINT NULL AFTER quiz_id');
PREPARE migration FROM @migration_sql;
EXECUTE migration;
DEALLOCATE PREPARE migration;

SET @migration_sql = IF(EXISTS(SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='quiz_submission' AND index_name='idx_submission_member'),
  'SELECT ''member index already exists'' AS migration',
  'ALTER TABLE quiz_submission ADD INDEX idx_submission_member (member_id,id)');
PREPARE migration FROM @migration_sql;
EXECUTE migration;
DEALLOCATE PREPARE migration;

SET @migration_sql = IF(EXISTS(SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema=DATABASE() AND table_name='quiz_submission' AND constraint_name='fk_submission_member'),
  'SELECT ''member foreign key already exists'' AS migration',
  'ALTER TABLE quiz_submission ADD CONSTRAINT fk_submission_member FOREIGN KEY (member_id) REFERENCES member_account(id) ON DELETE RESTRICT');
PREPARE migration FROM @migration_sql;
EXECUTE migration;
DEALLOCATE PREPARE migration;
