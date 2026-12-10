package com.skilldevelopment.position;

import com.skilldevelopment.position.RoadmapService.Step;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class RoadmapServiceTest {
    @Test
    void progressIsRoundedAverageAndEmptyRoadmapIsComplete() {
        var first = new Step(1, 1, "Java", 3, 4, 100, 1, "COMPLETED", "");
        var second = new Step(2, 2, "Git", 0, 2, 25, 1, "IN_PROGRESS", "");
        assertThat(RoadmapService.overall(List.of(first, second))).isEqualTo(63);
        assertThat(RoadmapService.overall(List.of())).isEqualTo(100);
        assertThat(RoadmapService.status(0)).isEqualTo("NOT_STARTED");
        assertThat(RoadmapService.status(25)).isEqualTo("IN_PROGRESS");
        assertThat(RoadmapService.status(100)).isEqualTo("COMPLETED");
    }
}
