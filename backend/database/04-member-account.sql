USE survey_db;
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
