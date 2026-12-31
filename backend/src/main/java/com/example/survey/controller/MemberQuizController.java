package com.example.survey.controller;
import com.example.survey.config.AccountSession;
import com.example.survey.dto.ApiResponse;
import com.example.survey.dto.QuizWrites.Publish;
import com.example.survey.service.MemberQuizService;
import com.example.survey.service.MemberQuizService.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
@RestController @RequestMapping("/api/member/quizzes")
public class MemberQuizController {
 private final MemberQuizService service;private final AccountSession sessions;
 public MemberQuizController(MemberQuizService service,AccountSession sessions){this.service=service;this.sessions=sessions;}
 @GetMapping public ApiResponse<List<OwnQuiz>> list(HttpServletRequest request){return ApiResponse.ok(service.list(sessions.requireVerified(request).getId()));}
 @GetMapping("/{id}") public ApiResponse<OwnQuiz> detail(@PathVariable Long id,HttpServletRequest request){return ApiResponse.ok(service.detail(sessions.requireVerified(request).getId(),id));}
 @GetMapping("/{id}/statistics") public ApiResponse<com.example.survey.dto.QuizViews.Statistics> statistics(@PathVariable Long id,HttpServletRequest request){return ApiResponse.ok(service.statistics(sessions.requireVerified(request).getId(),id));}
 @PostMapping @ResponseStatus(HttpStatus.CREATED) public ApiResponse<OwnQuiz> create(@Valid @RequestBody Input input,HttpServletRequest request){return ApiResponse.ok(service.create(sessions.requireVerified(request).getId(),input));}
 @PutMapping("/{id}") public ApiResponse<OwnQuiz> update(@PathVariable Long id,@Valid @RequestBody Input input,HttpServletRequest request){return ApiResponse.ok(service.update(sessions.requireVerified(request).getId(),id,input));}
 @PostMapping("/{id}/publish") public ApiResponse<OwnQuiz> publish(@PathVariable Long id,@Valid @RequestBody Publish input,HttpServletRequest request){return ApiResponse.ok(service.publish(sessions.requireVerified(request).getId(),id,input));}
 @PostMapping("/{id}/close") public ApiResponse<OwnQuiz> close(@PathVariable Long id,@Valid @RequestBody Publish input,HttpServletRequest request){return ApiResponse.ok(service.close(sessions.requireVerified(request).getId(),id,input));}
}
