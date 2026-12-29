-- 管理連線執行；可重跑，只補齊會員作答的可空關聯，不更動既有回答。
USE survey_db;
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
