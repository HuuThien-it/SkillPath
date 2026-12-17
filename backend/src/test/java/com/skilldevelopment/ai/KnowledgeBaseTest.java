package com.skilldevelopment.ai;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class KnowledgeBaseTest {
    private static final String HEADER = "id\ttitle\troles\tsource\tsection\ttext\n";
    private static final String ROW = "demo\tDemo\tHR\tdocs/SRS_TRACEABILITY.md\tSection\tNội dung\n";
    @Test void loadsVersionedCorpus() throws Exception {
        var kb = KnowledgeBase.load();
        var ids = java.util.stream.Stream.of("ADMIN","HR","MANAGER","EMPLOYEE")
            .flatMap(r -> kb.forRole(r).stream()).map(KnowledgeBase.Article::id).distinct().toList();
        assertEquals(10, ids.size());
        assertEquals("skillpath-kb-v1", KnowledgeBase.VERSION);
    }
    @Test void rolesHaveDifferentScope() throws Exception {
        var kb = KnowledgeBase.load();
        assertTrue(kb.find("EMPLOYEE", "account-administration").isEmpty());
        assertTrue(kb.find("ADMIN", "account-administration").isPresent());
        assertTrue(kb.find("HR", "manager-scope").isPresent());
        assertTrue(kb.find("MANAGER", "manager-scope").isPresent());
        assertTrue(kb.find("EMPLOYEE", "manager-scope").isEmpty());
    }
    @Test void unknownRolesFailClosed() throws Exception {
        var kb = KnowledgeBase.load();
        assertTrue(kb.forRole(null).isEmpty()); assertTrue(kb.forRole("UNKNOWN").isEmpty());
        assertTrue(kb.forRole("admin").isEmpty());
    }
    @Test void vietnameseAndProvenancePreserved() throws Exception {
        var article = KnowledgeBase.load().find("EMPLOYEE", "skill-gap").orElseThrow();
        assertTrue(article.text().contains("kỹ năng"));
        assertEquals("docs/SRS_TRACEABILITY.md", article.source());
        assertFalse(article.section().isBlank());
        assertEquals(40, KnowledgeBase.SOURCE_COMMIT.length());
    }
    @Test void catalogAndRolesAreImmutable() {
        var list = KnowledgeBase.parse(HEADER + ROW).forRole("HR");
        assertThrows(UnsupportedOperationException.class, list::clear);
        assertThrows(UnsupportedOperationException.class, () -> list.getFirst().roles().add("ADMIN"));
    }
    @Test void rejectsDuplicateIds() { assertThrows(IllegalArgumentException.class, () -> KnowledgeBase.parse(HEADER + ROW + ROW)); }
    @Test void rejectsUnknownRoles() { assertThrows(IllegalArgumentException.class, () -> KnowledgeBase.parse(HEADER + ROW.replace("\tHR\t", "\tUNKNOWN\t"))); }
    @Test void rejectsUnapprovedPaths() { assertThrows(IllegalArgumentException.class, () -> KnowledgeBase.parse(HEADER + ROW.replace("docs/SRS_TRACEABILITY.md", "../../secret"))); }
    @Test void rejectsMalformedAndEmptyCorpus() {
        for (String raw : java.util.List.of("bad", HEADER, HEADER + "incomplete", HEADER + ROW.replace("Nội dung", " ")))
            assertThrows(IllegalArgumentException.class, () -> KnowledgeBase.parse(raw));
    }
    @Test void rejectsOversizedText() { assertThrows(IllegalArgumentException.class, () -> KnowledgeBase.parse(HEADER + ROW.replace("Nội dung", "x".repeat(1401)))); }
}
