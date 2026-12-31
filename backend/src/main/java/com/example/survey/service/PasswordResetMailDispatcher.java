package com.example.survey.service;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
@Service
public class PasswordResetMailDispatcher {
 private final EmailVerificationService verification;
 public PasswordResetMailDispatcher(EmailVerificationService verification){this.verification=verification;}
 @Async("passwordResetMailExecutor") public void request(String email){
  try{verification.requestPasswordReset(email);}catch(RuntimeException error){
   // Deliberately omit email, verification code and provider exception details.
   LoggerFactory.getLogger(getClass()).warn("Password reset mail could not complete; check database and SMTP availability.");
  }
 }
}
