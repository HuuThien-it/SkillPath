package com.skilldevelopment.people;

import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class PeopleSearchServiceTest {
    @Test
    void appliesTheSameNormalizedCriteriaToThePageAndTotal() {
        var repository = mock(PeopleSearchRepository.class);
        var criteria = new PeopleSearchRepository.Query("qa_manager", "MANAGER", 5, 3, "Git");
        var employee = new PeopleSearchService.Match(4, "QA Employee", "Git", 4, true);
        when(repository.find(criteria, 20, 10)).thenReturn(List.of(employee));
        when(repository.count(criteria)).thenReturn(23L);
        var result = new PeopleSearchService(repository).search("qa_manager", "MANAGER", 5, 3, " Git ", 2, 10);
        assertEquals(new PeopleSearchService.Page(List.of(employee), 23, 2, 10), result);
        verify(repository).find(criteria, 20, 10);
        verify(repository).count(criteria);
    }
}
