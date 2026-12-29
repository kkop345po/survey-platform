package com.example.survey.dto;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
public final class QuizViews {
    private QuizViews() {}
    public record PageResult<T>(List<T> content, int page, int size, long totalElements, int totalPages) {}
    public record Summary(Long id, String title, String description, LocalDate startDate, LocalDate endDate,
            boolean isPublished, long version, LocalDateTime updatedAt, String status,
            long questionCount, long submissionCount) {}
    public record Detail(Long id, String title, String description, LocalDate startDate, LocalDate endDate,
            boolean isPublished, long version, LocalDateTime updatedAt, String status, List<QuestionView> questions) {}
    public record QuestionView(Long id, int questionNo, String title, String type, boolean isRequired, List<OptionView> options) {}
    public record OptionView(Long id, int optionNo, String optionText) {}
    public record Statistics(Long quizId, long submissionCount, List<QuestionStatistics> questions) {}
    public record QuestionStatistics(Long questionId, long answeredCount, List<OptionStatistics> options, List<String> textAnswers) {}
    public record OptionStatistics(Long optionId, long selectCount) {}
}
