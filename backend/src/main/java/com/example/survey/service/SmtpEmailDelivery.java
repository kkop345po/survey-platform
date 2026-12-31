package com.example.survey.service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
@Service
public class SmtpEmailDelivery implements EmailDelivery {
 private final JavaMailSender sender;private final String from;
 public SmtpEmailDelivery(JavaMailSender sender,@Value("${survey.mail.from:survey@example.invalid}") String from){this.sender=sender;this.from=from;}
 public void send(String email,String subject,String text){
  var message=new SimpleMailMessage();message.setFrom(from);message.setTo(email);message.setSubject(subject);message.setText(text);
  try{sender.send(message);}catch(org.springframework.mail.MailException error){throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"驗證信暫時無法寄出，請確認本機測試信箱已啟動後重試。");}
 }
}
