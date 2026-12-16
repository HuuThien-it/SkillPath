package com.skilldevelopment.ai;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class CopilotChatPolicyTest {
    @Test void requiresConfirmation() { assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents("Java", List.of(), false)); }
    @Test void buildsAlternatingRoles() {
        var c = CopilotChatPolicy.contents("Tuần 2?", List.of(new CopilotChatPolicy.Turn("Java?", "Học OOP")), true);
        assertEquals(List.of("user", "model", "user"), c.stream().map(x -> x.get("role")).toList());
    }
    @Test void rejectsBlankAndOversize() {
        for (String q : List.of(" ", "x".repeat(601), "abc" + (char)0)) assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents(q, List.of(), true));
    }
    @Test void rejectsMissingAndExcessHistory() {
        assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents("Java", null, true));
        var t = new CopilotChatPolicy.Turn("Java?", "OOP");
        assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents("Java", List.of(t,t,t,t), true));
    }
    @Test void rejectsObviousSecretsAndContactPatterns() {
        for (String q : List.of("user@example.com", "0901234567", "API key: test-secret", "mật khẩu: abc"))
            assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents(q, List.of(), true));
    }
    @Test void checksAllHistoryFields() {
        assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents("Java", List.of(new CopilotChatPolicy.Turn("Java?", "user@example.com")), true));
        assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents("Java", List.of(new CopilotChatPolicy.Turn("Java?", "x".repeat(1601))), true));
    }
    @Test void acceptsVietnameseAndNormalArithmetic() {
        assertEquals(1, CopilotChatPolicy.contents("Tính 18/30 × 100%", List.of(), true).size());
    }
}
