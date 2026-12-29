package com.example.survey.repository;
import com.example.survey.entity.Question;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface QuestionRepository extends JpaRepository<Question, Long> {
    List<Question> findByQuizIdOrderByQuestionNoAsc(Long quizId);
    @Query("select q.quizId as quizId, count(q) as total from Question q where q.quizId in :ids group by q.quizId")
    List<CountByQuiz> countByQuizIds(@Param("ids") Collection<Long> ids);
    interface CountByQuiz { Long getQuizId(); long getTotal(); }
}
