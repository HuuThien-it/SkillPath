package com.skilldevelopment.auth;

import jakarta.persistence.LockModeType;
import com.skilldevelopment.people.PersonSearch;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long>, JpaSpecificationExecutor<UserAccount> {
    Optional<UserAccount> findByUsernameIgnoreCase(String username);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<UserAccount> findOneByUsernameIgnoreCase(String username);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select account from UserAccount account where account.id = :id")
    Optional<UserAccount> findLockedById(@Param("id") long id);

    @Query("select account.id from UserAccount account where lower(account.username) = lower(:username)")
    Optional<Long> findIdByUsername(@Param("username") String username);

    @Query("""
            select e from UserAccount e
            where (:role is null or e.role = :role) and (:active is null or e.active = :active) and
            """ + PersonSearch.HQL_PREDICATE)
    Page<UserAccount> search(String person, UserRole role, Boolean active, Pageable pageable);

    boolean existsByUsernameIgnoreCase(String username);
    List<UserAccount> findAllByOrderByIdAsc();
    List<UserAccount> findByDepartmentIdOrderByIdAsc(long departmentId);
    boolean existsByDepartmentId(long departmentId);
}
