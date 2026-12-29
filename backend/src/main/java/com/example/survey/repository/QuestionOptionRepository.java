package com.example.survey.repository;
import com.example.survey.entity.QuestionOption;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface QuestionOptionRepository extends JpaRepository<QuestionOption, Long> {
    List<QuestionOption> findByQuestionIdInOrderByOptionNoAsc(Collection<Long> ids);
}
