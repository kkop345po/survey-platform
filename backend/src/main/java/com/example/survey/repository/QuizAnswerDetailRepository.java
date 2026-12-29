package com.example.survey.repository;
import com.example.survey.entity.QuizAnswerDetail;
import com.example.survey.entity.QuestionType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface QuizAnswerDetailRepository extends JpaRepository<QuizAnswerDetail, Long> {
    List<QuizAnswerDetail> findBySubmissionIdAndQuizIdOrderByIdAsc(Long submissionId,Long quizId);
    List<QuizAnswerDetail> findByQuizIdAndSubmissionIdInOrderByIdAsc(Long quizId,java.util.Collection<Long> submissionIds);
    @Query("select a.questionId as questionId, count(distinct a.submissionId) as total from QuizAnswerDetail a where a.quizId = :id group by a.questionId")
    List<AnsweredCount> countAnswered(@Param("id") Long quizId);
    @Query("select a.questionId as questionId, a.selectedOptionId as optionId, count(a) as total from QuizAnswerDetail a where a.quizId = :id and a.selectedOptionId is not null group by a.questionId, a.selectedOptionId")
    List<OptionCount> countOptions(@Param("id") Long quizId);
    List<QuizAnswerDetail> findByQuizIdAndQuestionTypeOrderByIdDesc(Long quizId, QuestionType type);
    interface AnsweredCount { Long getQuestionId(); long getTotal(); }
    interface OptionCount { Long getQuestionId(); Long getOptionId(); long getTotal(); }
}
