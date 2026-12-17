package com.skilldevelopment.ai;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class KnowledgeRetrieverTest {
    private KnowledgeRetriever real() throws Exception { return new KnowledgeRetriever(KnowledgeBase.load()); }
    private static final String HEADER = "id\ttitle\troles\tsource\tsection\ttext\n";
    private static String row(String id, String title, String role, String text) {
        return id + "\t" + title + "\t" + role + "\tdocs/SRS_TRACEABILITY.md\tSection\t" + text + "\n";
    }
    private KnowledgeRetriever synthetic() {
        return new KnowledgeRetriever(KnowledgeBase.parse(HEADER +
            row("beta", "Hướng dẫn zircon", "HR", "Zircon demo") +
            row("alpha", "Hướng dẫn zircon", "HR", "Zircon demo") +
            row("secret", "quasar", "ADMIN", "quasar tuyệt mật")));
    }
    @Test void approvalRanksFirst() throws Exception {
        assertEquals("skill-approval", real().search("EMPLOYEE", "Quy trình xét duyệt kỹ năng", 3).getFirst().chunk().id());
    }
    @Test void vietnameseAccentNormalization() throws Exception {
        var r = real();
        assertEquals(r.search("EMPLOYEE", "Khoảng cách kỹ năng", 3), r.search("EMPLOYEE", "KHOANG CACH KY NANG", 3));
        assertEquals("skill-gap", r.search("EMPLOYEE", "Khoảng cách kỹ năng", 3).getFirst().chunk().id());
    }
    @Test void englishSkillGap() throws Exception {
        assertEquals("skill-gap", real().search("EMPLOYEE", "Skill Gap", 3).getFirst().chunk().id());
    }
    @Test void roadmapRanksFirst() throws Exception {
        assertEquals("roadmap", real().search("EMPLOYEE", "Lộ trình phát triển năng lực", 3).getFirst().chunk().id());
    }
    @Test void noMatchAndGenericQuestions() throws Exception {
        var r = real();
        assertTrue(r.search("HR", "quang phổ thiên hà", 3).isEmpty());
        assertTrue(r.search("HR", "Tôi muốn biết cách làm như thế nào?", 3).isEmpty());
        assertTrue(r.search("HR", "", 3).isEmpty());
        assertTrue(r.search("HR", null, 3).isEmpty());
    }
    @Test void roleFilteringBeforeScoring() {
        var r = synthetic();
        assertTrue(r.search("HR", "quasar", 3).isEmpty());
        assertEquals("secret", r.search("ADMIN", "quasar", 3).getFirst().chunk().id());
    }
    @Test void unknownRoleFailsClosed() throws Exception {
        var r = real();
        for (String role : new String[]{null, "unknown", "admin"})
            assertTrue(r.search(role, "Skill Gap", 3).isEmpty());
    }
    @Test void stableTieAndTopK() {
        var r = synthetic();
        assertEquals(java.util.List.of("alpha", "beta"), r.search("HR", "zircon", 3).stream().map(h -> h.chunk().id()).toList());
        assertEquals(1, r.search("HR", "zircon", 1).size());
    }
    @Test void noSubstringMatch() {
        assertTrue(synthetic().search("HR", "zir", 3).isEmpty());
    }
    @Test void queryAndLimitBounds() {
        var r = synthetic();
        assertThrows(IllegalArgumentException.class, () -> r.search("HR", "x".repeat(601), 3));
        assertThrows(IllegalArgumentException.class, () -> r.search("HR", "zircon", 4));
        assertThrows(IllegalArgumentException.class, () -> r.search("HR", "zircon", 0));
        assertThrows(IllegalArgumentException.class, () -> r.search("HR", "zircon\u0000", 3));
    }
    @Test void metadataAndImmutableResults() throws Exception {
        var hits = real().search("EMPLOYEE", "Khoảng cách kỹ năng", 1);
        var chunk = hits.getFirst().chunk();
        assertEquals("docs/SRS_TRACEABILITY.md", chunk.source());
        assertEquals(KnowledgeBase.SOURCE_COMMIT, chunk.sourceCommit());
        assertEquals(KnowledgeBase.VERSION, chunk.corpusVersion());
        assertFalse(chunk.section().isBlank());
        assertTrue(chunk.text().contains("kỹ năng"));
        assertThrows(UnsupportedOperationException.class, hits::clear);
    }
    @Test void restrictedCorpusIdsNeverReturned() throws Exception {
        var r = real();
        for (String role : java.util.List.of("ADMIN", "HR", "MANAGER", "EMPLOYEE")) {
            var permitted = KnowledgeBase.load().forRole(role).stream().map(KnowledgeBase.Article::id).toList();
            for (String q : java.util.List.of("Quản trị tài khoản", "Phạm vi quyền Manager", "Gợi ý vị trí công việc", "Skill Gap"))
                assertTrue(r.search(role, q, 3).stream().allMatch(h -> permitted.contains(h.chunk().id())));
        }
    }
}
