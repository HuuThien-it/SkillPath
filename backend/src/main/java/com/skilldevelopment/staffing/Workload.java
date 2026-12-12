package com.skilldevelopment.staffing;

import java.time.LocalDate;
import java.util.Collection;
import java.util.TreeMap;

final class Workload {
    private Workload() {}
    record Allocation(long employeeId, LocalDate startsOn, LocalDate endsOn, int allocation) {}

    static int peak(Collection<Allocation> intervals, LocalDate from, LocalDate until) {
        // End dates are inclusive. Epoch days allow the closing event after a one-day interval.
        var changes = new TreeMap<Long, Integer>();
        for (var interval : intervals) {
            long start = Math.max(from.toEpochDay(), interval.startsOn().toEpochDay());
            long end = Math.min(until.toEpochDay(), interval.endsOn().toEpochDay());
            if (end < start) continue;
            changes.merge(start, interval.allocation(), Integer::sum);
            changes.merge(end + 1, -interval.allocation(), Integer::sum);
        }
        int active = 0;
        int peak = 0;
        for (int change : changes.values()) {
            active += change;
            peak = Math.max(peak, active);
        }
        return peak;
    }
}
