package com.example.survey.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "question_option")
public class QuestionOption extends IdentifiedEntity {
    @Column(name = "question_id", nullable = false)
    private Long questionId;

    @Column(name = "option_no", nullable = false)
    private int optionNo;

    @Column(name = "option_text", nullable = false, length = 200)
    private String optionText;

    protected QuestionOption() {}
    public QuestionOption(Long questionId, int no, String text) { this.questionId=questionId; this.optionNo=no; this.optionText=text; }

    public Long getQuestionId() { return questionId; }
    public int getOptionNo() { return optionNo; }
    public String getOptionText() { return optionText; }
}
