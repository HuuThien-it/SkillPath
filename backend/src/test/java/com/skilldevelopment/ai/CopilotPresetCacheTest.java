package com.skilldevelopment.ai;

import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CopilotPresetCacheTest {
    @Test void hitAndExpiryAtBoundary() {
        AtomicLong now = new AtomicLong();
        var c = new CopilotPresetCache(now::get, 100, 2);
        assertNull(c.get("a")); c.put("a", "answer");
        now.set(99); assertEquals("answer", c.get("a"));
        now.set(100); assertNull(c.get("a"));
    }
    @Test void isolatesKeysAndReplacesOnlyOnSuccess() {
        var c = new CopilotPresetCache(() -> 0L, 100, 2);
        c.put("m:a", "one"); c.put("m:b", "two");
        c.put("m:a", ""); c.put("m:a", null); c.put("m:a", "x".repeat(12001));
        assertEquals("one", c.get("m:a")); assertEquals("two", c.get("m:b"));
        assertNull(c.get("other:a")); c.put("m:a", "new"); assertEquals("new", c.get("m:a"));
    }
    @Test void evictsLeastRecentlyUsed() {
        var c = new CopilotPresetCache(() -> 0L, 100, 2);
        c.put("a", "one"); c.put("b", "two"); c.get("a"); c.put("c", "three");
        assertNull(c.get("b")); assertEquals("one", c.get("a")); assertEquals("three", c.get("c"));
    }
    @Test void rejectsInvalidConfiguration() {
        assertThrows(IllegalArgumentException.class, () -> new CopilotPresetCache(() -> 0L, 0, 2));
        assertThrows(IllegalArgumentException.class, () -> new CopilotPresetCache(() -> 0L, 100, 0));
    }
}
