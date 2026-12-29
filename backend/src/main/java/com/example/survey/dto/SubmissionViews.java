package com.example.survey.dto;
import java.time.LocalDateTime;
import java.util.Map;
public final class SubmissionViews {
    private SubmissionViews() {}
    public record Summary(Long id,String name,String email,LocalDateTime submittedAt) {}
    public record Respondent(String name,String phone,String email,Short age) {}
    public record Detail(Long id,Long surveyId,Respondent respondent,Map<String,String> answers,LocalDateTime submittedAt) {}
}
