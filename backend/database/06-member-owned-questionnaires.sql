USE survey_db;
CREATE TABLE IF NOT EXISTS member_quiz (
 quiz_id BIGINT NOT NULL PRIMARY KEY,
 member_id BIGINT NOT NULL,
 visibility VARCHAR(16) NOT NULL,
 share_token VARCHAR(32) NOT NULL UNIQUE,
 INDEX idx_member_quiz_owner (member_id,quiz_id),
 CONSTRAINT fk_member_quiz_quiz FOREIGN KEY (quiz_id) REFERENCES quiz(id) ON DELETE CASCADE,
 CONSTRAINT fk_member_quiz_owner FOREIGN KEY (member_id) REFERENCES member_account(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
