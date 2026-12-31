package com.example.survey.controller;
import com.example.survey.config.AccountSession;
import com.example.survey.dto.ApiResponse;
import com.example.survey.dto.AccountViews.Profile;
import com.example.survey.service.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController @RequestMapping("/api/member/email")
public class EmailVerificationController {
 public record Code(@NotNull @Pattern(regexp="[0-9]{6}") String code){}
 public record Change(@NotBlank @Size(max=254) String email,@NotBlank @Size(max=64) String currentPassword,@NotNull @PositiveOrZero Long version){}
 private final EmailVerificationService service;private final AccountSession sessions;
 public EmailVerificationController(EmailVerificationService service,AccountSession sessions){this.service=service;this.sessions=sessions;}
 @GetMapping("/status") public ApiResponse<EmailVerificationService.Status> status(HttpServletRequest r){return ApiResponse.ok(service.status(sessions.require(r).getId()));}
 @PostMapping("/verification/request") public ApiResponse<EmailVerificationService.Status> request(HttpServletRequest r){return ApiResponse.ok(service.requestVerification(sessions.require(r).getId()));}
 @PostMapping("/verification/confirm") public ApiResponse<Profile> verify(@Valid @RequestBody Code input,HttpServletRequest r){return finish(service.verify(sessions.require(r).getId(),"REGISTRATION",input.code()),r);}
 @PostMapping("/change/request") public ApiResponse<EmailVerificationService.Status> change(@Valid @RequestBody Change input,HttpServletRequest r){return ApiResponse.ok(service.requestChange(sessions.require(r).getId(),input.email(),input.currentPassword(),input.version()));}
 @PostMapping("/change/confirm") public ApiResponse<Profile> changeVerify(@Valid @RequestBody Code input,HttpServletRequest r){return finish(service.verify(sessions.require(r).getId(),"CHANGE",input.code()),r);}
 private ApiResponse<Profile> finish(EmailVerificationService.Result result,HttpServletRequest r){if(result.error()!=null)throw new ResponseStatusException(result.status(),result.error());sessions.establish(r,result.account());return ApiResponse.ok(AccountService.view(result.account()));}
}
