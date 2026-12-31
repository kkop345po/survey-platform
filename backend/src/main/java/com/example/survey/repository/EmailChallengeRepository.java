package com.example.survey.repository;
import com.example.survey.entity.EmailChallenge;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface EmailChallengeRepository extends JpaRepository<EmailChallenge,Long>{
 Optional<EmailChallenge> findByMemberIdAndPurpose(Long memberId,String purpose);
 List<EmailChallenge> findByMemberId(Long memberId);
}
