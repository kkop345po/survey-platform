package com.example.survey.entity;
import jakarta.persistence.*;
import java.util.UUID;
import java.time.LocalDateTime;
@Entity @Table(name="member_quiz")
public class MemberQuiz {
 @Id @Column(name="quiz_id") private Long quizId;
 @Column(name="member_id",nullable=false) private Long memberId;
 @Column(nullable=false,length=16) private String visibility;
 @Column(name="share_token",nullable=false,unique=true,length=32) private String shareToken;
 @Column(name="closed_at") private LocalDateTime closedAt;
 protected MemberQuiz(){}
 public MemberQuiz(Long quizId,Long memberId,String visibility){this.quizId=quizId;this.memberId=memberId;this.visibility=visibility;this.shareToken=UUID.randomUUID().toString().replace("-","");}
 public Long getQuizId(){return quizId;} public Long getMemberId(){return memberId;} public String getVisibility(){return visibility;} public String getShareToken(){return shareToken;}
 public void visibility(String value){this.visibility=value;}
 public LocalDateTime getClosedAt(){return closedAt;}
 public void close(LocalDateTime now){this.closedAt=now;}
}
