package com.example.survey.dto;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
public final class AccountViews {
    private AccountViews(){}
    public record Register(@NotBlank @Size(max=100) String name,@NotBlank @Size(max=254) String email,
        @NotNull @Pattern(regexp="09[0-9]{8}") String phone,@NotNull @Size(min=8,max=64) String password){}
    public record Login(@NotBlank @Size(max=254) String email,@NotBlank @Size(max=64) String password){}
    public record Update(@NotBlank @Size(max=100) String name,@NotNull @Pattern(regexp="09[0-9]{8}") String phone,
        @NotNull @PositiveOrZero Long version,@Size(max=64) String currentPassword,@Size(max=64) String newPassword){}
    public record Profile(Long id,String name,String email,String phone,String role,long version,boolean emailVerified){}
    public record Status(boolean authenticated,Profile account){}
    public record History(Long id,Long quizId,String title,LocalDateTime submittedAt){}
    public record OwnDetail(QuizViews.Detail survey,SubmissionViews.Detail response){}
}
