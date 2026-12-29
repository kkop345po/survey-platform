package com.example.survey.dto;
/** 不直接序列化 Entity；所有 API 使用明確的回傳資料。 */
public record ApiResponse<T>(boolean success, String message, T data) {
    public static <T> ApiResponse<T> ok(T data) { return new ApiResponse<>(true, "查詢成功", data); }
    public static ApiResponse<Void> error(String message) { return new ApiResponse<>(false, message, null); }
}
