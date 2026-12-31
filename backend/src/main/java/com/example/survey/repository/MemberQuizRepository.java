package com.example.survey.repository;
import com.example.survey.entity.MemberQuiz;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface MemberQuizRepository extends JpaRepository<MemberQuiz,Long>{
 List<MemberQuiz> findByMemberIdOrderByQuizIdDesc(Long memberId);
}
