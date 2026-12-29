package com.example.survey.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "question")
public class Question extends IdentifiedEntity {
    @Column(name = "quiz_id", nullable = false)
    private Long quizId;

    @Column(name = "question_no", nullable = false)
    private int questionNo;

    @Column(name = "title", nullable = false, length = 300)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 20)
    private QuestionType type;

    @JdbcTypeCode(SqlTypes.TINYINT)
    @Column(name = "is_required", nullable = false)
    private boolean required;

    protected Question() {}
    public Question(Long quizId, int no, String title, QuestionType type, boolean required) {
        this.quizId=quizId; this.questionNo=no; this.title=title; this.type=type; this.required=required;
    }

    public Long getQuizId() { return quizId; }
    public int getQuestionNo() { return questionNo; }
    public String getTitle() { return title; }
    public QuestionType getType() { return type; }
    public boolean isRequired() { return required; }
}
