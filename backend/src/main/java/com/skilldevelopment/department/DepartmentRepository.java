package com.skilldevelopment.department;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface DepartmentRepository extends JpaRepository<Department, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Department d where d.id = :id")
    Optional<Department> lockById(@Param("id") long id);

    @Query("""
            select d from Department d
            where (:active is null or d.active = :active)
              and (:term = '' or locate(:term, lower(d.code)) > 0 or locate(:term, lower(d.name)) > 0)
            order by d.code
            """)
    List<Department> search(@Param("term") String term, @Param("active") Boolean active);
}
