package com.example.survey.repository;
import com.example.survey.entity.QuizSubmission;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface QuizSubmissionRepository extends JpaRepository<QuizSubmission, Long>, org.springframework.data.jpa.repository.JpaSpecificationExecutor<QuizSubmission> {
    java.util.Optional<QuizSubmission> findByIdAndQuizId(Long id,Long quizId);
    java.util.Optional<QuizSubmission> findByIdAndMemberId(Long id,Long memberId);
    @Query(value="select s.id as id,s.quizId as quizId,q.title as title,s.submitTime as submittedAt from QuizSubmission s join Quiz q on q.id=s.quizId where s.memberId=:id and lower(q.title) like :pattern escape '\\' order by s.id desc",
        countQuery="select count(s) from QuizSubmission s join Quiz q on q.id=s.quizId where s.memberId=:id and lower(q.title) like :pattern escape '\\'")
    org.springframework.data.domain.Page<HistoryItem> memberHistory(@Param("id") Long id,@Param("pattern") String pattern,org.springframework.data.domain.Pageable pageable);
    interface HistoryItem {Long getId();Long getQuizId();String getTitle();java.time.LocalDateTime getSubmittedAt();}
    long countByQuizId(Long quizId);
    long countByQuizIdAndMemberId(Long quizId,Long memberId);
    @Query("select distinct s.quizId from QuizSubmission s where s.quizId in :ids and (s.memberId = :memberId or lower(trim(s.email)) = :email)")
    List<Long> participated(@Param("ids") Collection<Long> ids,@Param("memberId") Long memberId,@Param("email") String email);
    @Query("select count(s) from QuizSubmission s where s.quizId = :id and lower(trim(s.email)) = :email")
    long countEmail(@Param("id") Long id, @Param("email") String email);
    @Query("select s.quizId as quizId, count(s) as total from QuizSubmission s where s.quizId in :ids group by s.quizId")
    List<QuestionRepository.CountByQuiz> countByQuizIds(@Param("ids") Collection<Long> ids);
}
