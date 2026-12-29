package com.example.survey.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import com.example.survey.entity.QuestionType;

public final class QuizWrites {
    private QuizWrites() {}
    public record Save(@NotBlank @Size(max=120) String title, @NotBlank @Size(max=3000) String description,
        @NotNull LocalDate startDate, @NotNull LocalDate endDate, @NotNull Boolean published, @PositiveOrZero Long version,
        @NotNull @Size(min=1,max=100) List<@NotNull @Valid QuestionInput> questions) {}
    public record QuestionInput(@NotBlank @Size(max=300) String title, @NotNull QuestionType type,
        @NotNull Boolean required, @NotNull @Size(max=20) List<@NotBlank @Size(max=200) String> options) {}
    public record Publish(@NotNull @PositiveOrZero Long version) {}
    public record Answer(@NotNull @Positive Long questionId, @Size(max=20) List<@NotNull @Positive Long> optionIds, @Size(max=2000) String text) {}
    public record Submission(@NotNull @PositiveOrZero Long version,
        @NotBlank @Size(max=100) String name, @NotNull @Pattern(regexp="09[0-9]{8}") String phone,
        @NotBlank @Size(max=254) String email, @Min(0) @Max(150) Short age,
        @NotNull @Size(max=100) List<@NotNull @Valid Answer> answers, @Positive Long memberId) {}
    public record Receipt(Long submissionId, Long quizId, LocalDateTime submittedAt) {}
    public record DeleteItem(@NotNull @Positive Long id, @NotNull @PositiveOrZero Long version) {}
    public record DeleteBatch(@NotNull @Size(min=1,max=100) List<@NotNull @Valid DeleteItem> quizzes) {}
    public record Deleted(List<Long> deletedIds) {}
}
