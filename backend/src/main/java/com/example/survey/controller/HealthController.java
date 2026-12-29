package com.example.survey.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 第一個測試 API：確認 Java 後端能正常回應 HTTP 請求。
 * 此端點不會連線資料庫，也不代表 MySQL 連線已完成。
 */
@RestController
public class HealthController {

    @GetMapping("/api/health")
    public HealthResponse health() {
        return new HealthResponse("UP", "後端啟動成功");
    }

    public record HealthResponse(String status, String message) {
    }
}
