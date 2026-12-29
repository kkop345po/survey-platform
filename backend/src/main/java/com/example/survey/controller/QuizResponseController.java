package com.example.survey.controller;
import com.example.survey.dto.ApiResponse;
import com.example.survey.dto.QuizViews.PageResult;
import com.example.survey.dto.SubmissionViews.*;
import com.example.survey.service.QuizResponseService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/quizzes/{quizId}/submissions")
public class QuizResponseController {
    private final QuizResponseService service;
    public QuizResponseController(QuizResponseService service){this.service=service;}
    @GetMapping public ApiResponse<PageResult<Summary>> list(@PathVariable Long quizId,@RequestParam(defaultValue="") String keyword,
        @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size) {return ApiResponse.ok(service.list(quizId,keyword,page,size));}
    @GetMapping("/{submissionId}") public ApiResponse<Detail> detail(@PathVariable Long quizId,@PathVariable Long submissionId){return ApiResponse.ok(service.detail(quizId,submissionId));}
    @GetMapping("/export") public org.springframework.http.ResponseEntity<byte[]> export(@PathVariable Long quizId,
        @RequestParam(defaultValue="") String keyword,@RequestParam(defaultValue="false") boolean includeIdentity){
        return org.springframework.http.ResponseEntity.ok()
            .contentType(org.springframework.http.MediaType.parseMediaType("text/csv;charset=UTF-8"))
            .header("Content-Disposition","attachment; filename=\"survey-"+quizId+"-responses.csv\"")
            .header("Cache-Control","no-store").body(service.exportCsv(quizId,keyword,includeIdentity));
    }
}
