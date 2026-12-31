package com.example.survey.service;
import com.example.survey.entity.*;
import com.example.survey.repository.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
@Service @Transactional
public class EmailVerificationService {
 public record Pending(String email,LocalDateTime expiresAt,long resendAfterSeconds){}
 public record Status(boolean verified,String email,Pending verification,Pending change,String localInboxUrl){}
 public record Result(MemberAccount account,HttpStatus status,String error){public static Result error(HttpStatus status,String error){return new Result(null,status,error);}}
 private final MemberAccountRepository accounts;private final EmailChallengeRepository challenges;private final EmailDelivery delivery;private final PasswordEncoder passwords;private final Clock clock;private final boolean enabled;private final String mailbox;
 private final SecureRandom random=new SecureRandom();
 public EmailVerificationService(MemberAccountRepository accounts,EmailChallengeRepository challenges,EmailDelivery delivery,PasswordEncoder passwords,Clock clock,@Value("${survey.email-verification.enabled:true}") boolean enabled,@Value("${survey.mail.mode:local}") String mode,@Value("${survey.mail.local-inbox-url:http://localhost:8025}") String mailbox){this.accounts=accounts;this.challenges=challenges;this.delivery=delivery;this.passwords=passwords;this.clock=clock;this.enabled=enabled;this.mailbox="local".equals(mode)?mailbox:null;}
 public boolean enabled(){return enabled;}
 private LocalDateTime now(){return LocalDateTime.now(clock);}
 private MemberAccount lock(Long id){return accounts.lockById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"請重新登入。"));}
 public void registration(MemberAccount account){if(enabled){account.requireEmailVerification();send(account,"REGISTRATION",account.getEmail());}}
 public Status requestVerification(Long id){var account=lock(id);if(account.isEmailVerified())bad("此 Email 已完成驗證。");send(account,"REGISTRATION",account.getEmail());return status(id);}
 public Status requestChange(Long id,String email,String currentPassword,Long version){
  var account=lock(id);String target=normalize(email);
  if(version==null||version!=account.getVersion())throw new ResponseStatusException(HttpStatus.CONFLICT,"會員資料已更新，請重新載入後修改。");
  if(currentPassword==null||currentPassword.getBytes(StandardCharsets.UTF_8).length>72||!passwords.matches(currentPassword,account.getPasswordHash()))bad("目前密碼不正確，無法變更 Email。");
  if(target.equals(account.getEmail()))bad("新 Email 與目前帳號相同。");
  if(accounts.existsByEmail(target))throw new ResponseStatusException(HttpStatus.CONFLICT,"這個 Email 已被使用，請選擇其他信箱。");
  send(account,"CHANGE",target);return status(id);
 }
 private void send(MemberAccount account,String purpose,String email){
  var now=now();var existing=challenges.findByMemberIdAndPurpose(account.getId(),purpose);
  if(existing.isPresent()&&Duration.between(existing.get().getSentAt(),now).getSeconds()<60)throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"請等待 60 秒後再重新寄送驗證碼。");
  String code=String.format(Locale.ROOT,"%06d",random.nextInt(1_000_000)),nonce=UUID.randomUUID().toString().replace("-","");
  var challenge=existing.orElseGet(()->new EmailChallenge(account.getId(),purpose));challenge.replace(email,nonce,hash(nonce,code),account.getAuthVersion(),now);challenges.saveAndFlush(challenge);
  delivery.send(email,"問卷平台｜"+("RESET".equals(purpose)?"重設密碼驗證碼":"CHANGE".equals(purpose)?"變更 Email 驗證碼":"Email 驗證碼"),"你的驗證碼是："+code+"\n\n驗證碼 10 分鐘內有效，僅能使用一次。請勿將驗證碼提供給其他人。\n若不是你本人操作，可忽略這封信。");
 }
 @Transactional(readOnly=true) public Status status(Long id){var account=accounts.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"請重新登入。"));return new Status(account.isEmailVerified(),account.getEmail(),pending(id,"REGISTRATION"),pending(id,"CHANGE"),mailbox);}
 private Pending pending(Long id,String purpose){return challenges.findByMemberIdAndPurpose(id,purpose).filter(c->c.getUsedAt()==null).map(c->new Pending(c.getTargetEmail(),c.getExpiresAt(),Math.max(0,60-Duration.between(c.getSentAt(),now()).getSeconds()))).orElse(null);}
 // Invalid attempts return a value so their counters commit before the controller sends an error.
 public Result verify(Long id,String purpose,String code){
  var account=lock(id);var challenge=challenges.findByMemberIdAndPurpose(id,purpose).orElse(null);var now=now();
  if(challenge==null||challenge.getUsedAt()!=null)return Result.error(HttpStatus.CONFLICT,"驗證碼不存在或已使用，請重新寄送。");
  if(!now.isBefore(challenge.getExpiresAt())||challenge.getAuthVersion()!=account.getAuthVersion())return Result.error(HttpStatus.CONFLICT,"驗證碼已失效，請重新寄送。");
  if(challenge.getAttempts()>=5)return Result.error(HttpStatus.TOO_MANY_REQUESTS,"驗證已達 5 次，請重新寄送驗證碼。");
  if(!MessageDigest.isEqual(hash(challenge.getNonce(),code).getBytes(StandardCharsets.US_ASCII),challenge.getCodeHash().getBytes(StandardCharsets.US_ASCII))){challenge.attempt();challenges.flush();return Result.error(HttpStatus.BAD_REQUEST,"驗證碼不正確，請重新確認。剩餘 "+(5-challenge.getAttempts())+" 次機會。");}
  if("CHANGE".equals(purpose)){
   if(accounts.existsByEmail(challenge.getTargetEmail()))return Result.error(HttpStatus.CONFLICT,"這個 Email 已被使用，原帳號尚未變更。");
   account.changeEmail(challenge.getTargetEmail(),now);
  }else{
   if(!account.getEmail().equals(challenge.getTargetEmail()))return Result.error(HttpStatus.CONFLICT,"信箱已變更，請重新寄送。");
   account.verifyEmail(now);
  }
  challenges.findByMemberId(id).forEach(c->c.consume(now));accounts.flush();challenges.flush();return new Result(account,HttpStatus.OK,null);
 }
 // Called by a bounded background dispatcher; the public request response never discloses membership.
 public void requestPasswordReset(String email){
  var found=accounts.findByEmail(normalize(email));if(found.isEmpty())return;
  var account=lock(found.get().getId());if(!account.getEmail().equals(normalize(email)))return;
  var previous=challenges.findByMemberIdAndPurpose(account.getId(),"RESET");
  if(previous.isPresent()&&Duration.between(previous.get().getSentAt(),now()).getSeconds()<60)return;
  send(account,"RESET",account.getEmail());
 }
 public Result resetPassword(String email,String code,String newPassword){
  AccountService.password(newPassword);String normalized=normalize(email);
  var found=accounts.findByEmail(normalized);if(found.isEmpty())return resetError();
  var account=lock(found.get().getId());var now=now();
  var challenge=challenges.findByMemberIdAndPurpose(account.getId(),"RESET").orElse(null);
  if(!account.getEmail().equals(normalized)||challenge==null||challenge.getUsedAt()!=null||!now.isBefore(challenge.getExpiresAt())||challenge.getAuthVersion()!=account.getAuthVersion()||!challenge.getTargetEmail().equals(normalized)||challenge.getAttempts()>=5)return resetError();
  if(!MessageDigest.isEqual(hash(challenge.getNonce(),code).getBytes(StandardCharsets.US_ASCII),challenge.getCodeHash().getBytes(StandardCharsets.US_ASCII))){challenge.attempt();challenges.flush();return resetError();}
  account.resetPassword(passwords.encode(newPassword),now);
  challenges.findByMemberId(account.getId()).forEach(c->c.consume(now));accounts.flush();challenges.flush();
  return new Result(account,HttpStatus.OK,null);
 }
 private static Result resetError(){return Result.error(HttpStatus.BAD_REQUEST,"驗證碼不正確或已失效，請確認信箱與最新驗證碼，或重新寄送。");}
 private static String hash(String nonce,String code){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest((nonce+":"+code).getBytes(StandardCharsets.UTF_8)));}catch(NoSuchAlgorithmException error){throw new IllegalStateException(error);}}
 private static String normalize(String value){String email=value.trim().toLowerCase(Locale.ROOT);if(!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))bad("請輸入有效的新 Email。");return email;}
 private static void bad(String message){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
}
