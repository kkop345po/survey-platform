package com.example.survey.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "quiz_submission")
public class QuizSubmission extends IdentifiedEntity {
    @Column(name = "quiz_id", nullable = false)
    private Long quizId;
    @Column(name="member_id") private Long memberId;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "phone", nullable = false, length = 10)
    private String phone;

    @Column(name = "email", nullable = false, length = 254)
    private String email;

    @Column(name = "email_normalized", length = 254, insertable = false, updatable = false)
    private String emailNormalized;

    @Column(name = "age")
    private Short age;

    @Column(name = "submit_time", nullable = false, updatable = false)
    private LocalDateTime submitTime;

    protected QuizSubmission() {}
    public QuizSubmission(Long quizId, String name, String phone, String email, Short age, LocalDateTime now) {
        this.quizId=quizId; this.name=name; this.phone=phone; this.email=email; this.age=age; this.submitTime=now;
    }

    public Long getQuizId() { return quizId; }
    public Long getMemberId(){return memberId;}
    public void assignMember(Long memberId){this.memberId=memberId;}
    public String getName() { return name; }
    public String getPhone() { return phone; }
    public String getEmail() { return email; }
    public String getEmailNormalized() { return emailNormalized; }
    public Short getAge() { return age; }
    public LocalDateTime getSubmitTime() { return submitTime; }
}
