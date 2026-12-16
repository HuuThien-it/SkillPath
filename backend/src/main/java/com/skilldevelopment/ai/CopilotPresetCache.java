package com.skilldevelopment.ai;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.LongSupplier;

/** Process-local cache for authorized fixed demo prompts only. No user data. */
final class CopilotPresetCache {
    private record Entry(String text, long savedAt) { }
    private final Map<String, Entry> entries = new LinkedHashMap<>(16, .75f, true);
    private final LongSupplier clock;
    private final long ttl;
    private final int capacity;

    CopilotPresetCache(LongSupplier clock, long ttl, int capacity) {
        if (ttl <= 0 || capacity <= 0) throw new IllegalArgumentException();
        this.clock = clock; this.ttl = ttl; this.capacity = capacity;
    }
    synchronized String get(String key) {
        Entry entry = entries.get(key);
        if (entry == null) return null;
        if (clock.getAsLong() - entry.savedAt() >= ttl) {
            entries.remove(key); return null;
        }
        return entry.text();
    }
    synchronized void put(String key, String text) {
        if (text == null || text.isBlank() || text.length() > 12000) return;
        entries.put(key, new Entry(text, clock.getAsLong()));
        while (entries.size() > capacity) entries.remove(entries.keySet().iterator().next());
    }
}
