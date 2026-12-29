package com.example.survey.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "quiz_answer_detail")
public class QuizAnswerDetail extends IdentifiedEntity {
    @Column(name = "submission_id", nullable = false)
    private Long submissionId;

    @Column(name = "quiz_id", nullable = false)
    private Long quizId;

    @Column(name = "question_id", nullable = false)
    private Long questionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "question_type", nullable = false, length = 20)
    private QuestionType questionType;

    @Column(name = "selected_option_id")
    private Long selectedOptionId;

    @Column(name = "answer_text", columnDefinition = "TEXT")
    private String answerText;

    @Column(name = "answer_slot", insertable = false, updatable = false)
    private Long answerSlot;

    protected QuizAnswerDetail() {}
    public QuizAnswerDetail(Long submissionId, Long quizId, Long questionId, QuestionType type, Long optionId, String text) {
        this.submissionId=submissionId; this.quizId=quizId; this.questionId=questionId; this.questionType=type;
        this.selectedOptionId=optionId; this.answerText=text;
    }

    public Long getSubmissionId() { return submissionId; }
    public Long getQuizId() { return quizId; }
    public Long getQuestionId() { return questionId; }
    public QuestionType getQuestionType() { return questionType; }
    public Long getSelectedOptionId() { return selectedOptionId; }
    public String getAnswerText() { return answerText; }
    public Long getAnswerSlot() { return answerSlot; }
}
