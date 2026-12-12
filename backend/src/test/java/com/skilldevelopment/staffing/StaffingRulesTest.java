package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class StaffingRulesTest {
    @Test
    void matchingExplainsEachOfficialLevelAndMissingRecord() {
        var result = new CandidateMatchingCalculator().calculate(List.of(
                new Requirement(1, "Java", 4), new Requirement(2, "Spring Boot", 3),
                new Requirement(3, "MySQL", 3), new Requirement(4, "Git", 3)),
                Map.of(1L, 5, 2L, 2, 3L, 4, 4L, 3));
        assertThat(result.score()).isEqualByComparingTo("75.00");
        assertThat(result.met()).isEqualTo(3);
        assertThat(result.levelGap()).isEqualTo(1);

        var missing = new CandidateMatchingCalculator().calculate(List.of(new Requirement(1, "Java", 4)), Map.of());
        assertThat(missing.skills().getFirst().officialLevel()).isNull();
        assertThat(missing.missing()).isEqualTo(1);
        assertThat(missing.levelGap()).isEqualTo(4);
    }

    @Test
    void absentRequirementsHaveNoScore() {
        var calculator = new CandidateMatchingCalculator();
        assertThat(calculator.calculate(null, Map.of()).score()).isNull();
        assertThat(calculator.calculate(List.of(), Map.of()).score()).isNull();
    }

    @Test
    void overlappingIntervalsPeakAndEndIsInclusive() {
        var first = LocalDate.of(2026, 12, 1);
        var last = first.plusDays(9);
        var existing = List.of(new Workload.Allocation(1, first.minusDays(2), first.plusDays(4), 60),
                new Workload.Allocation(1, first.plusDays(4), last.plusDays(1), 40));
        assertThat(Workload.peak(existing, first, last)).isEqualTo(100);
        assertThat(Workload.peak(existing, first.plusDays(5), last)).isEqualTo(40);
    }

    @Test
    void disjointIntervalsDoNotSum() {
        var date = LocalDate.of(2026, 12, 1);
        var existing = List.of(new Workload.Allocation(1, date, date, 60),
                new Workload.Allocation(1, date.plusDays(1), date.plusDays(5), 75));
        assertThat(Workload.peak(existing, date, date.plusDays(5))).isEqualTo(75);
        assertThat(Workload.peak(existing, date.minusDays(2), date.minusDays(1))).isZero();
    }

    @Test
    void lifecycleRequiresExplicitOrderedTransitionsAndTerminalStatesStayClosed() {
        assertThat(ProjectStatus.DRAFT.canTransitionTo(ProjectStatus.OPEN)).isTrue();
        assertThat(ProjectStatus.DRAFT.canTransitionTo(ProjectStatus.COMPLETED)).isFalse();
        assertThat(ProjectStatus.OPEN.canTransitionTo(ProjectStatus.IN_PROGRESS)).isTrue();
        assertThat(ProjectStatus.IN_PROGRESS.canTransitionTo(ProjectStatus.COMPLETED)).isTrue();
        assertThat(ProjectStatus.IN_PROGRESS.canTransitionTo(ProjectStatus.CANCELLED)).isTrue();
        assertThat(ProjectStatus.CANCELLED.canTransitionTo(ProjectStatus.OPEN)).isFalse();
        assertThat(ProjectStatus.COMPLETED.canTransitionTo(ProjectStatus.CANCELLED)).isFalse();
    }
}
