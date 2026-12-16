package com.skilldevelopment.ai;

import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CopilotFoundationTest {
    @Test void employeeCannotUseAggregateTopics() {
        assertNull(CopilotCatalog.find("EMPLOYEE", "analytics"));
        assertNotNull(CopilotCatalog.find("EMPLOYEE", "skill-gap"));
    }
    @Test void adminCannotUseEmployeeTopics() { assertNull(CopilotCatalog.find("ADMIN", "roadmap")); }
    @Test void unknownRoleAndTopicAreRejected() {
        assertTrue(CopilotCatalog.forRole(null).isEmpty());
        assertTrue(CopilotCatalog.forRole("UNKNOWN").isEmpty());
        assertNull(CopilotCatalog.find("HR", "arbitrary question"));
    }
    @Test void roleCatalogIsNotEmpty() {
        for (String role : List.of("ADMIN", "HR", "MANAGER", "EMPLOYEE")) assertFalse(CopilotCatalog.forRole(role).isEmpty());
    }
    @Test void parsesTextAndExcludesThoughts() {
        assertEquals("A\nB", GeminiAnswer.read(Map.of("candidates", List.of(Map.of("finishReason", "STOP", "content", Map.of("parts", List.of(Map.of("text", "private", "thought", true), Map.of("text", "A"), Map.of("text", "B"))))))));
    }
    @Test void incompleteAndEmptyAnswersAreRejected() {
        assertEquals("", GeminiAnswer.read(null));
        assertEquals("", GeminiAnswer.read(Map.of("candidates", List.of(Map.of("finishReason", "MAX_TOKENS")))));
        assertEquals("", GeminiAnswer.read(Map.of("candidates", List.of())));
    }
    @Test void distinguishesTransportTimeouts() {
        assertTrue(CopilotTransportFailure.isTimeout(new java.net.http.HttpTimeoutException("test")));
        assertTrue(CopilotTransportFailure.isTimeout(new RuntimeException(new java.net.SocketTimeoutException("test"))));
        assertTrue(CopilotTransportFailure.isTimeout(new RuntimeException(new java.net.http.HttpConnectTimeoutException("test"))));
        assertFalse(CopilotTransportFailure.isTimeout(new java.net.ConnectException("test")));
        assertFalse(CopilotTransportFailure.isTimeout(new IllegalStateException("timeout")));
        assertFalse(CopilotTransportFailure.isTimeout(null));
    }
    @Test void budgetResetsOnlyAfterWindow() {
        AtomicLong now = new AtomicLong(); CopilotBudget budget = new CopilotBudget(now::get);
        for (int i = 0; i < 6; i++) assertTrue(budget.allow());
        assertFalse(budget.allow()); now.set(TimeUnit.MINUTES.toNanos(1) - 1); assertFalse(budget.allow());
        now.incrementAndGet(); assertTrue(budget.allow());
    }
}
