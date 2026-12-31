USE survey_db;
ALTER TABLE member_account ADD COLUMN email_verified TINYINT NOT NULL DEFAULT 1;
CREATE TABLE email_challenge (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT NOT NULL,
 purpose VARCHAR(16) NOT NULL,
 target_email VARCHAR(254) NOT NULL,
 nonce VARCHAR(32) NOT NULL,
 code_hash VARCHAR(64) NOT NULL,
 expires_at DATETIME(6) NOT NULL,
 sent_at DATETIME(6) NOT NULL,
 attempts INT NOT NULL DEFAULT 0,
 used_at DATETIME(6) NULL,
 auth_version BIGINT NOT NULL,
 UNIQUE KEY uk_email_challenge (member_id,purpose),
 CONSTRAINT fk_email_challenge_member FOREIGN KEY(member_id) REFERENCES member_account(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
