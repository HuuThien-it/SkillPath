package com.skilldevelopment.position;

import com.skilldevelopment.position.PositionModels.Gap;
import com.skilldevelopment.position.PositionModels.RequiredSkill;
import com.skilldevelopment.position.PositionModels.State;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

class PositionGapTest {
    @ParameterizedTest
    @CsvSource({"0,4,MISSING", "2,2,NEED_IMPROVEMENT", "4,0,ACHIEVED", "5,0,ACHIEVED"})
    void comparesConfirmedLevel(int confirmed, int difference, State status) {
        Gap gap = Gap.compare(new RequiredSkill(1, "Java", 4), confirmed);

        assertThat(gap.confirmedLevel()).isEqualTo(confirmed);
        assertThat(gap.requiredLevel()).isEqualTo(4);
        assertThat(gap.gap()).isEqualTo(difference);
        assertThat(gap.status()).isEqualTo(status);
    }
}
