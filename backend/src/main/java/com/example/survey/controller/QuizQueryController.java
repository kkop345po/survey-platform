package com.example.survey.controller;
import com.example.survey.dto.ApiResponse;
import com.example.survey.dto.QuizViews.*;
import com.example.survey.service.QuizQueryService;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/quizzes")
public class QuizQueryController {
    private final QuizQueryService service;
    public QuizQueryController(QuizQueryService service) { this.service = service; }
    @GetMapping
    public ApiResponse<PageResult<Summary>> list(
            @RequestParam(defaultValue = "") String keyword,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return ApiResponse.ok(service.search(keyword, startDate, endDate, page, size));
    }
    @GetMapping("/{id}")
    public ApiResponse<Detail> detail(@PathVariable Long id,@RequestParam(required=false) String access) { return ApiResponse.ok(service.sharedDetail(id,access)); }
    @GetMapping("/{id}/statistics")
    public ApiResponse<Statistics> statistics(@PathVariable Long id) { return ApiResponse.ok(service.statistics(id)); }
}
