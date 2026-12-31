package com.example.survey.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="email_challenge",uniqueConstraints=@UniqueConstraint(columnNames={"member_id","purpose"}))
public class EmailChallenge extends IdentifiedEntity {
 @Column(name="member_id",nullable=false) private Long memberId;
 @Column(nullable=false,length=16) private String purpose;
 @Column(name="target_email",nullable=false,length=254) private String targetEmail;
 @Column(nullable=false,length=32) private String nonce;
 @Column(name="code_hash",nullable=false,length=64) private String codeHash;
 @Column(name="expires_at",nullable=false) private LocalDateTime expiresAt;
 @Column(name="sent_at",nullable=false) private LocalDateTime sentAt;
 @Column(nullable=false) private int attempts;
 @Column(name="used_at") private LocalDateTime usedAt;
 @Column(name="auth_version",nullable=false) private long authVersion;
 protected EmailChallenge(){}
 public EmailChallenge(Long memberId,String purpose){this.memberId=memberId;this.purpose=purpose;}
 public void replace(String email,String nonce,String hash,long version,LocalDateTime now){this.targetEmail=email;this.nonce=nonce;this.codeHash=hash;this.authVersion=version;sentAt=now;expiresAt=now.plusMinutes(10);attempts=0;usedAt=null;}
 public String getTargetEmail(){return targetEmail;}public String getNonce(){return nonce;}public String getCodeHash(){return codeHash;}public LocalDateTime getExpiresAt(){return expiresAt;}public LocalDateTime getSentAt(){return sentAt;}public int getAttempts(){return attempts;}public LocalDateTime getUsedAt(){return usedAt;}public long getAuthVersion(){return authVersion;}
 public void attempt(){attempts++;}public void consume(LocalDateTime now){usedAt=now;}
}
