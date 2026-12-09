package com.skilldevelopment.auth;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByUsernameIgnoreCase(String username);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<UserAccount> findOneByUsernameIgnoreCase(String username);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select account from UserAccount account where account.id = :id")
    Optional<UserAccount> findLockedById(@org.springframework.data.repository.query.Param("id") long id);

    boolean existsByUsernameIgnoreCase(String username);
    List<UserAccount> findAllByOrderByIdAsc();
}
