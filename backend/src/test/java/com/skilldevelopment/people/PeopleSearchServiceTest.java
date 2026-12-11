package com.skilldevelopment.people;

import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class PeopleSearchServiceTest {
    @Test
    void appliesTheSameNormalizedCriteriaToThePageAndTotal() {
        var repository = mock(PeopleSearchRepository.class);
        var input = new PeopleSearchService.Criteria(null, " QA ", null, 5L, 3, " Git ", null, null, null);
        var criteria = input.normalized();
        var employee = new PeopleSearchService.Match(4, "QA Employee", "Git", 4, true, "QA", null);
        when(repository.find("qa_manager", "MANAGER", criteria, 20, 10)).thenReturn(List.of(employee));
        when(repository.count("qa_manager", "MANAGER", criteria)).thenReturn(23L);
        var result = new PeopleSearchService(repository).search("qa_manager", "MANAGER", input, 2, 10);
        assertEquals(new PeopleSearchService.Page(List.of(employee), 23, 2, 10), result);
        verify(repository).find("qa_manager", "MANAGER", criteria, 20, 10);
        verify(repository).count("qa_manager", "MANAGER", criteria);
    }

    @Test
    void escapesFormulasAndCsvDelimiters() {
        assertEquals("\"'  =1+2\"", PeopleSearchService.csvCell(" \t=1+2"));
        assertEquals("\"Nguyễn, \"\"Thiện\"\"\"", PeopleSearchService.csvCell("Nguyễn, \"Thiện\""));
    }
}
