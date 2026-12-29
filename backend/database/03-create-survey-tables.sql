-- 問卷系統第一版資料表。由管理連線執行，應用程式帳號沒有建表權限。
-- 只建立不存在的資料表；不刪表、不清除資料，也不變更既有資料表。
USE survey_db;

-- 1. 問卷主檔：狀態依 is_published 與日期計算，不另外儲存「進行中」等文字。
CREATE TABLE IF NOT EXISTS quiz (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '問卷 ID',
    title VARCHAR(120) NOT NULL COMMENT '問卷標題',
    description TEXT NOT NULL COMMENT '問卷說明，最多 3000 字',
    start_date DATE NOT NULL COMMENT '開放開始日期，包含當日',
    end_date DATE NOT NULL COMMENT '開放結束日期，包含當日',
    is_published TINYINT NOT NULL DEFAULT 0 COMMENT '0 草稿、1 已發布',
    version BIGINT NOT NULL DEFAULT 0 COMMENT '供後端檢查同時編輯的版本號',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) COMMENT '建立時間',
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
        ON UPDATE CURRENT_TIMESTAMP(6) COMMENT '最後修改時間',
    PRIMARY KEY (id),
    KEY idx_quiz_public_dates (is_published, start_date, end_date, id),
    CONSTRAINT ck_quiz_title CHECK (CHAR_LENGTH(TRIM(title)) > 0),
    CONSTRAINT ck_quiz_description CHECK (CHAR_LENGTH(TRIM(description)) BETWEEN 1 AND 3000),
    CONSTRAINT ck_quiz_dates CHECK (end_date >= start_date),
    CONSTRAINT ck_quiz_published CHECK (is_published IN (0, 1)),
    CONSTRAINT ck_quiz_version CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='問卷主檔';

-- 2. 題目：一份問卷可有多道題目，question_no 決定顯示順序。
CREATE TABLE IF NOT EXISTS question (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '題目 ID',
    quiz_id BIGINT NOT NULL COMMENT '所屬問卷 ID',
    question_no INT NOT NULL COMMENT '題目排列順序，從 1 開始',
    title VARCHAR(300) NOT NULL COMMENT '題目內容',
    type VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL
        COMMENT 'SINGLE 單選、MULTIPLE 複選、TEXT 文字',
    is_required TINYINT NOT NULL DEFAULT 0 COMMENT '是否必填',
    PRIMARY KEY (id),
    UNIQUE KEY uk_question_order (quiz_id, question_no),
    UNIQUE KEY uk_question_identity (id, quiz_id, type),
    CONSTRAINT fk_question_quiz FOREIGN KEY (quiz_id) REFERENCES quiz (id) ON DELETE CASCADE,
    CONSTRAINT ck_question_no CHECK (question_no >= 1),
    CONSTRAINT ck_question_title CHECK (CHAR_LENGTH(TRIM(title)) > 0),
    CONSTRAINT ck_question_type CHECK (type IN ('SINGLE', 'MULTIPLE', 'TEXT')),
    CONSTRAINT ck_question_required CHECK (is_required IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='問卷題目';

-- 3. 選項：單選／複選題的每個選項各自一筆；文字題不需要選項。
CREATE TABLE IF NOT EXISTS question_option (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '選項 ID',
    question_id BIGINT NOT NULL COMMENT '所屬題目 ID',
    option_no INT NOT NULL COMMENT '選項排列順序，從 1 開始',
    option_text VARCHAR(200) NOT NULL COMMENT '選項顯示文字',
    PRIMARY KEY (id),
    UNIQUE KEY uk_option_order (question_id, option_no),
    UNIQUE KEY uk_option_identity (question_id, id),
    CONSTRAINT fk_option_question FOREIGN KEY (question_id) REFERENCES question (id) ON DELETE CASCADE,
    CONSTRAINT ck_option_no CHECK (option_no >= 1),
    CONSTRAINT ck_option_text CHECK (CHAR_LENGTH(TRIM(option_text)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='題目選項';

-- 4. 填寫紀錄：保留每次填寫當下的基本資料，不依賴會員帳號。
CREATE TABLE IF NOT EXISTS quiz_submission (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '填寫紀錄 ID',
    quiz_id BIGINT NOT NULL COMMENT '填寫的問卷 ID',
    name VARCHAR(100) NOT NULL COMMENT '填寫當下的姓名',
    phone VARCHAR(10) NOT NULL COMMENT '09 開頭的十碼手機號碼',
    email VARCHAR(254) NOT NULL COMMENT '填寫當下的電子郵件',
    email_normalized VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs
        GENERATED ALWAYS AS (LOWER(TRIM(email))) STORED COMMENT '系統自動去頭尾空白並轉小寫，請勿手動填值',
    age SMALLINT DEFAULT NULL COMMENT '選填年齡',
    submit_time DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) COMMENT '正式送出時間',
    PRIMARY KEY (id),
    UNIQUE KEY uk_submission_email (quiz_id, email_normalized),
    UNIQUE KEY uk_submission_identity (id, quiz_id),
    KEY idx_submission_recent (quiz_id, id DESC),
    CONSTRAINT fk_submission_quiz FOREIGN KEY (quiz_id) REFERENCES quiz (id) ON DELETE RESTRICT,
    CONSTRAINT ck_submission_name CHECK (CHAR_LENGTH(TRIM(name)) > 0),
    CONSTRAINT ck_submission_phone CHECK (REGEXP_LIKE(phone, '^09[0-9]{8}$')),
    CONSTRAINT ck_submission_email CHECK (CHAR_LENGTH(TRIM(email)) > 0),
    CONSTRAINT ck_submission_age CHECK (age IS NULL OR age BETWEEN 0 AND 150)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='填寫紀錄與當時的基本資料';

-- 5. 回答明細：單選／文字各一筆，複選每個選取的選項各一筆；未填的選填題不新增明細。
CREATE TABLE IF NOT EXISTS quiz_answer_detail (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '回答明細 ID',
    submission_id BIGINT NOT NULL COMMENT '所屬填寫紀錄 ID',
    quiz_id BIGINT NOT NULL COMMENT '與填寫紀錄、題目相同的問卷 ID，用於關聯檢查',
    question_id BIGINT NOT NULL COMMENT '所回答的題目 ID',
    question_type VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '必須與原題目的題型一致',
    selected_option_id BIGINT DEFAULT NULL COMMENT '選擇題的選項 ID；文字題為 NULL',
    answer_text TEXT DEFAULT NULL COMMENT '文字題回答，最多 2000 字；選擇題為 NULL',
    answer_slot BIGINT GENERATED ALWAYS AS
        (CASE WHEN question_type = 'MULTIPLE' THEN selected_option_id ELSE 0 END) STORED
        COMMENT '系統產生：防止單選／文字重複回答，以及複選重複勾同一選項',
    PRIMARY KEY (id),
    UNIQUE KEY uk_answer_once (submission_id, question_id, answer_slot),
    KEY idx_answer_statistics (question_id, selected_option_id),
    KEY idx_answer_submission (submission_id, quiz_id),
    KEY idx_answer_question (question_id, quiz_id, question_type),
    CONSTRAINT fk_answer_submission FOREIGN KEY (submission_id, quiz_id)
        REFERENCES quiz_submission (id, quiz_id),
    CONSTRAINT fk_answer_question FOREIGN KEY (question_id, quiz_id, question_type)
        REFERENCES question (id, quiz_id, type),
    CONSTRAINT fk_answer_option FOREIGN KEY (question_id, selected_option_id)
        REFERENCES question_option (question_id, id),
    CONSTRAINT ck_answer_shape CHECK (
        (question_type = 'TEXT' AND selected_option_id IS NULL AND answer_text IS NOT NULL
            AND CHAR_LENGTH(TRIM(answer_text)) BETWEEN 1 AND 2000)
        OR
        (question_type IN ('SINGLE', 'MULTIPLE') AND selected_option_id IS NOT NULL AND answer_text IS NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='問卷回答明細';
