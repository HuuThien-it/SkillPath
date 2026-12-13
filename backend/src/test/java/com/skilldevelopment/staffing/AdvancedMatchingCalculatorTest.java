package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class AdvancedMatchingCalculatorTest {
    private final CandidateMatchingCalculator calculator = new CandidateMatchingCalculator();
    private final List<Requirement> policy = List.of(
            new Requirement(1, "Java", 4, 3, RequirementType.MANDATORY),
            new Requirement(2, "Spring", 3, 1, RequirementType.PREFERRED));

    @Test
    void separatesWeightedCoverageFromPartialAttainmentAndLegacyCoverage() {
        var confirmed = Map.of(1L, 4, 2L, 2);
        var advanced = calculator.explain(policy, confirmed, 7, 0, null, Eligibility.NOT_EVALUATED);
        assertThat(calculator.calculate(policy, confirmed).score()).isEqualByComparingTo("50.00");
        assertThat(advanced.weightedCoverage()).isEqualByComparingTo("75.00");
        assertThat(advanced.weightedAttainment()).isEqualByComparingTo("91.67");
        assertThat(advanced.skills()).extracting(SkillDeficit::deficit).containsExactly(0, 1);
        assertThat(advanced.mandatoryGaps()).isEmpty();
        assertThat(advanced.policyVersion()).isEqualTo(7);
    }

    @Test
    void preservesMissingOfficialLevelAndCapsAttainment() {
        var advanced = calculator.explain(policy, Map.of(2L, 5), 0, 0, null, Eligibility.NOT_EVALUATED);
        assertThat(advanced.weightedCoverage()).isEqualByComparingTo("25.00");
        assertThat(advanced.weightedAttainment()).isEqualByComparingTo("25.00");
        assertThat(advanced.mandatoryGaps()).singleElement().satisfies(gap -> {
            assertThat(gap.officialLevel()).isNull();
            assertThat(gap.deficit()).isEqualTo(4);
        });
    }

    @Test
    void defaultsEqualWeightsAndLeavesEmptyRoleWithoutAScore() {
        var defaults = List.of(new Requirement(1, "Java", 4), new Requirement(2, "Spring", 3));
        var result = calculator.explain(defaults, Map.of(1L, 4), 0, 0, null, Eligibility.NOT_EVALUATED);
        assertThat(result.weightedCoverage()).isEqualByComparingTo("50.00");
        assertThat(result.mandatoryGaps()).isEmpty();
        var empty = calculator.explain(List.of(), Map.of(), 0, 0, null, Eligibility.NOT_EVALUATED);
        assertThat(empty.weightedAttainment()).isNull();
        assertThat(empty.weightedCoverage()).isNull();
    }
}
