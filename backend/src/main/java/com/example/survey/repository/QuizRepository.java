package com.example.survey.repository;
import com.example.survey.entity.Quiz;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
public interface QuizRepository extends JpaRepository<Quiz, Long>, JpaSpecificationExecutor<Quiz> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select q from Quiz q where q.id = :id")
    Optional<Quiz> lockById(@org.springframework.data.repository.query.Param("id") Long id);
    Optional<Quiz> findByIdAndPublishedTrue(Long id);
}
