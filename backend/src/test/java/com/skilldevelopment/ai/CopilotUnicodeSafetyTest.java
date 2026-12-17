package com.skilldevelopment.ai;

import java.text.Normalizer;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CopilotUnicodeSafetyTest {
    @Test void rejectsFormatControlsAndUnpairedSurrogates() {
        for (String q : List.of("Java\u200B", "Java\u202E", "Java\uFEFF", "Java" + (char) 0xD800))
            assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents(q, List.of(), true));
    }
    @Test void inspectsCompatibilityCharacters() {
        for (String q : List.of("demo＠example．com", "０９０１２３４５６７", "ｐａｓｓｗｏｒｄ： synthetic"))
            assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents(q, List.of(), true));
    }
    @Test void inspectsDecomposedVietnameseAndHistory() {
        String fake = Normalizer.normalize("mật khẩu: synthetic", Normalizer.Form.NFD);
        assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents(fake, List.of(), true));
        for (var turn : List.of(new CopilotChatPolicy.Turn("Java\u200B", "OOP"),
                new CopilotChatPolicy.Turn("Java", "demo＠example．com")))
            assertThrows(IllegalArgumentException.class, () -> CopilotChatPolicy.contents("SQL", List.of(turn), true));
    }
    @Test void preservesAllowedTextAndWhitespace() {
        String q = "Giải thích ＳＱＬ\nTính 18/30 × 100%";
        assertEquals(List.of(Map.of("role", "user", "parts", List.of(Map.of("text", q)))),
            CopilotChatPolicy.contents(q, List.of(), true));
    }
}
