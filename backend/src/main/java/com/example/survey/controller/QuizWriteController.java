package com.example.survey.controller;

import com.example.survey.dto.ApiResponse;
import com.example.survey.dto.QuizViews.*;
import com.example.survey.dto.QuizWrites.*;
import com.example.survey.service.*;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class QuizWriteController {
    private final QuizWriteService write;
    private final QuizQueryService query;
    private final com.example.survey.config.AccountSession sessions;
    public QuizWriteController(QuizWriteService write,QuizQueryService query,com.example.survey.config.AccountSession sessions) { this.write=write;this.query=query;this.sessions=sessions; }
    @GetMapping("/api/admin/quizzes")
    public ApiResponse<PageResult<Summary>> list(@RequestParam(defaultValue="") String keyword,
        @RequestParam(required=false) LocalDate startDate,@RequestParam(required=false) LocalDate endDate,
        @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size) {
        return ApiResponse.ok(query.search(keyword,startDate,endDate,page,size,true));
    }
    @GetMapping("/api/admin/quizzes/{id}")
    public ApiResponse<Detail> detail(@PathVariable Long id) { return ApiResponse.ok(query.detail(id,true)); }
    @GetMapping("/api/admin/quizzes/{id}/statistics") public ApiResponse<Statistics> statistics(@PathVariable Long id){return ApiResponse.ok(query.statistics(id,true));}
    @PostMapping("/api/admin/quizzes") @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Detail> create(@Valid @RequestBody Save input) { return ApiResponse.ok(write.create(input)); }
    @PutMapping("/api/admin/quizzes/{id}")
    public ApiResponse<Detail> update(@PathVariable Long id,@Valid @RequestBody Save input) { return ApiResponse.ok(write.update(id,input)); }
    @PostMapping("/api/admin/quizzes/{id}/publish")
    public ApiResponse<Detail> publish(@PathVariable Long id,@Valid @RequestBody Publish input) { return ApiResponse.ok(write.publish(id,input)); }
    @DeleteMapping("/api/admin/quizzes")
    public ApiResponse<Deleted> delete(@Valid @RequestBody DeleteBatch input) { return ApiResponse.ok(write.delete(input)); }
    @DeleteMapping("/api/admin/quizzes/{id}")
    public ApiResponse<Deleted> deleteOne(@PathVariable Long id,@RequestParam Long version) {
        if (id<=0 || version<0) throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST,"編號必須為正整數，版本不可為負數。");
        return ApiResponse.ok(write.delete(new DeleteBatch(java.util.List.of(new DeleteItem(id,version)))));
    }
    @PostMapping("/api/quizzes/{id}/submissions") @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Receipt> submit(@PathVariable Long id,@Valid @RequestBody Submission input,jakarta.servlet.http.HttpServletRequest request,@RequestParam(required=false) String access) {
        var member=sessions.current(request);
        if(member!=null&&!member.isEmailVerified())throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN,"請先驗證 Email 後再送出會員作答。");
        if(input.memberId()!=null && member==null)throw new org.springframework.web.server.ResponseStatusException(HttpStatus.UNAUTHORIZED,"會員登入已失效，請重新登入後送出；填寫內容已保留。");
        if(input.memberId()!=null && !input.memberId().equals(member.getId()))throw new org.springframework.web.server.ResponseStatusException(HttpStatus.CONFLICT,"登入帳號已變更，請使用原帳號重新登入後確認作答。");
        if(member!=null && !member.getEmail().equalsIgnoreCase(input.email().trim()))throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST,"會員作答請使用登入帳號的 Email。");
        return ApiResponse.ok(write.submit(id,input,member==null?null:member.getId(),access));
    }
}
