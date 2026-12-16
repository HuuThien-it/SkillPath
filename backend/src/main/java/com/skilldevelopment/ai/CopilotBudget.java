package com.skilldevelopment.ai;

import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;

/** Conservative process-local sliding-window budget for the QA demo. */
final class CopilotBudget {
    private final java.util.ArrayDeque<Long> calls = new java.util.ArrayDeque<>();
    private final LongSupplier nanoTime;
    private static final long WINDOW = TimeUnit.MINUTES.toNanos(1);
    CopilotBudget(LongSupplier nanoTime) { this.nanoTime = nanoTime; }
    synchronized boolean allow() {
        long now = nanoTime.getAsLong();
        while (!calls.isEmpty() && now - calls.getFirst() >= WINDOW) calls.removeFirst();
        if (calls.size() >= 6) return false;
        calls.addLast(now);
        return true;
    }
}
