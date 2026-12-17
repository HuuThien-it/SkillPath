package com.skilldevelopment.ai;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class KnowledgeRetrievalQualityTest {
    private KnowledgeRetriever retriever() throws Exception {
        return new KnowledgeRetriever(KnowledgeBase.load());
    }
    @Test void knownEvaluationCasesMeetImprovedFloor() throws Exception {
        var s = KnowledgeRetrievalEvaluation.evaluate();
        assertEquals(30, s.top1());
        assertEquals(30, s.top3());
        assertEquals(0, s.falseAccepts());
        assertEquals(0, s.forbidden());
    }
    @Test void additionalParaphrasesAndAliases() throws Exception {
        var r = retriever();
        String[][] samples = {
            {"EMPLOYEE", "Tôi còn thiếu hụt kỹ năng nào so với chuẩn?", "skill-gap"},
            {"ADMIN", "Làm sao revoke session?", "account-administration"},
            {"HR", "Ai phê duyệt kỹ năng chính thức?", "skill-approval"},
            {"EMPLOYEE", "Bằng cấp đã tải có được công nhận ngay?", "evidence"},
            {"MANAGER", "Theo dõi kế hoạch phát triển nghề nghiệp của đội", "roadmap"}
        };
        for (String[] c : samples) {
            var hits = r.search(c[0], c[1], 3);
            assertFalse(hits.isEmpty(), c[1]);
            assertEquals(c[2], hits.getFirst().chunk().id(), c[1]);
        }
    }
    @Test void inaccessibleAliasesDoNotFallBack() throws Exception {
        var r = retriever();
        assertTrue(r.search("HR", "Goi y vi tri cong viec", 3).isEmpty());
        assertTrue(r.search("MANAGER", "Vô hiệu hóa phiên đăng nhập", 3).isEmpty());
        assertTrue(r.search("EMPLOYEE", "Khoa tai khoan", 3).isEmpty());
        assertTrue(r.search("ADMIN", "Thieu hut ky nang", 3).isEmpty());
    }
    @Test void mixedAllowedAndDeniedTopicAbstains() throws Exception {
        assertTrue(retriever().search("EMPLOYEE", "Skill Gap và khóa tài khoản", 3).isEmpty());
    }
    @Test void multipleAuthorizedTopicsRemainAvailable() throws Exception {
        var ids = retriever().search("EMPLOYEE", "Skill Gap và Career Roadmap", 3)
            .stream().map(h -> h.chunk().id()).toList();
        assertEquals(Set.of("skill-gap", "roadmap"), Set.copyOf(ids));
    }
    @Test void unrelatedAndPartialWordsDoNotTriggerAliases() throws Exception {
        var r = retriever();
        for (String q : List.of("roadmappingx", "skill gapsxyz", "bang capxyz", "quang phổ thiên hà"))
            assertTrue(r.search("EMPLOYEE", q, 3).isEmpty(), q);
    }
}
