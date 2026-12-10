package com.skilldevelopment.people;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PeopleSearchService {
    public record Match(long employeeId, String fullName, String skillName, int level, boolean certificateMatched) { }
    public record Page(List<Match> items, long total, int page, int size) { }

    private final PeopleSearchRepository repository;

    public PeopleSearchService(PeopleSearchRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page search(String username, String role, long skillId, int minLevel, String certificate, int page, int size) {
        var query = new PeopleSearchRepository.Query(username, role, skillId, minLevel, certificate.strip());
        return new Page(repository.find(query, (long) page * size, size), repository.count(query), page, size);
    }
}
