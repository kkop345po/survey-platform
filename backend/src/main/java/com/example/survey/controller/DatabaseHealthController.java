package com.example.survey.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** 真正執行唯讀 SQL，確認後端能使用已設定的帳號連線資料庫。 */
@RestController
public class DatabaseHealthController {

    private static final Logger log = LoggerFactory.getLogger(DatabaseHealthController.class);
    private final JdbcTemplate jdbcTemplate;

    public DatabaseHealthController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/api/health/database")
    public ResponseEntity<DatabaseHealthResponse> databaseHealth() {
        try {
            Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            if (Integer.valueOf(1).equals(result)) {
                return ResponseEntity.ok(new DatabaseHealthResponse("UP", "MySQL 連線成功"));
            }
        } catch (DataAccessException exception) {
            // 回應不包含 JDBC URL、帳號、密碼或資料庫內部錯誤內容。
            log.warn("Database health check failed: {}", exception.getClass().getSimpleName());
        }

        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(new DatabaseHealthResponse("DOWN", "資料庫暫時無法連線，請檢查服務與連線設定"));
    }

    public record DatabaseHealthResponse(String status, String message) {
    }
}
