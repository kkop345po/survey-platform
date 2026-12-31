package com.example.survey.controller;
import com.example.survey.dto.ApiResponse;
import com.example.survey.service.EmailVerificationService;
import com.example.survey.service.PasswordResetMailDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController @RequestMapping("/api/member/password-reset")
public class PasswordResetController {
 public record Request(@NotBlank @Email @Size(max=254) String email){}
 public record Confirm(@NotBlank @Email @Size(max=254) String email,@NotNull @Pattern(regexp="[0-9]{6}") String code,@NotNull @Size(min=8,max=64) @Pattern(regexp="[ -~]*") String newPassword,@NotNull @Size(min=8,max=64) String confirmPassword){}
 public record Notice(String message,int resendAfterSeconds,String localInboxUrl){}
 private final PasswordResetMailDispatcher dispatcher;private final EmailVerificationService verification;private final String inbox;
 public PasswordResetController(PasswordResetMailDispatcher dispatcher,EmailVerificationService verification,@Value("${survey.mail.mode:local}") String mode,@Value("${survey.mail.local-inbox-url:http://localhost:8025}") String inbox){this.dispatcher=dispatcher;this.verification=verification;this.inbox="local".equals(mode)?inbox:null;}
 @PostMapping("/request") public ApiResponse<Notice> request(@Valid @RequestBody Request input){
  try{dispatcher.request(input.email().trim());}catch(TaskRejectedException error){/* Same response when the bounded queue is busy. */}
  return ApiResponse.ok(new Notice("若這個信箱已註冊，我們會寄送重設密碼驗證碼。請查看信箱；未收到時，可於 60 秒後重試。",60,inbox));
 }
 @PostMapping("/confirm") public ApiResponse<Notice> confirm(@Valid @RequestBody Confirm input,HttpServletRequest request){
  if(!input.newPassword().equals(input.confirmPassword()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"兩次輸入的新密碼不一致。");
  var result=verification.resetPassword(input.email(),input.code(),input.newPassword());
  // The service transaction has committed attempt counts before an error response is produced.
  if(result.error()!=null)throw new ResponseStatusException(result.status(),result.error());
  var session=request.getSession(false);if(session!=null)session.invalidate();
  return ApiResponse.ok(new Notice("密碼已更新，請使用新密碼重新登入。",0,null));
 }
}
