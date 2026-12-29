package com.example.survey.repository;
import com.example.survey.entity.MemberAccount;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
public interface MemberAccountRepository extends JpaRepository<MemberAccount,Long> {
    Optional<MemberAccount> findByEmail(String email);
    boolean existsByEmail(String email);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select a from MemberAccount a where a.id=:id")
    Optional<MemberAccount> lockById(@Param("id") Long id);
}
