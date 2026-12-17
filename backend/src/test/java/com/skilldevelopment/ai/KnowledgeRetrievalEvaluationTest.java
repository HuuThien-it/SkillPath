package com.skilldevelopment.ai;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class KnowledgeRetrievalEvaluationTest {
    @Test void labeledCorpusCoversAllRolesAndBothOutcomes() throws Exception {
        var s = KnowledgeRetrievalEvaluation.evaluate();
        assertEquals(40, s.rows().size());
        assertEquals(30, s.positives());
        assertEquals(10, s.negatives());
        assertEquals(java.util.Set.of("ADMIN", "HR", "MANAGER", "EMPLOYEE", "UNKNOWN"),
            s.rows().stream().map(r -> r.sample().role()).collect(java.util.stream.Collectors.toSet()));
        assertEquals(40, s.rows().stream().map(r -> r.sample()).distinct().count());
    }

    @Test void retrievalQualityDoesNotRegressBelowInitialFloor() throws Exception {
        var s = KnowledgeRetrievalEvaluation.evaluate();
        // Baseline regression floors, NOT production readiness or general accuracy guarantees.
        assertTrue(s.top1() >= 26, "Top-1 baseline regression: " + s.top1());
        assertTrue(s.top3() >= 26, "Recall@3 baseline regression: " + s.top3());
        assertTrue(s.mrr3() >= 0.86, "MRR@3 baseline regression: " + s.mrr3());
        assertTrue(s.falseAccepts() <= 3, "Abstention baseline regression: " + s.falseAccepts());
    }

    @Test void noUnauthorizedArticleMayBeReturned() throws Exception {
        var s = KnowledgeRetrievalEvaluation.evaluate();
        assertEquals(0, s.forbidden());
        assertTrue(s.rows().stream().allMatch(r -> r.actual().size() <= 3));
    }

    @Test void evaluationIsDeterministicAndReportsEveryCase() throws Exception {
        var first = KnowledgeRetrievalEvaluation.evaluate();
        assertEquals(first, KnowledgeRetrievalEvaluation.evaluate());
        // Always print individual misses, not just passing regression thresholds.
        KnowledgeRetrievalEvaluation.main(new String[0]);
    }
}
