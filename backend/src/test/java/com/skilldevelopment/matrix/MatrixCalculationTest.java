package com.skilldevelopment.matrix;

import static com.skilldevelopment.matrix.MatrixModels.Exposure.*;
import static org.assertj.core.api.Assertions.assertThat;

import com.skilldevelopment.matrix.MatrixModels.Skill;
import org.junit.jupiter.api.Test;

class MatrixCalculationTest {
    @Test
    void reportsEmptyDenominatorSeparatelyFromZeroCoverage() {
        assertThat(MatrixCalculation.percent(0, 0)).isNull();
        assertThat(MatrixCalculation.percent(0, 10)).isZero();
        assertThat(MatrixCalculation.percent(12, 20)).isEqualTo(60.0);
        assertThat(MatrixCalculation.percent(13, 40)).isEqualTo(32.5);
    }

    @Test
    void distinguishesUnconfirmedBelowThresholdAndExposure() {
        var column = MatrixCalculation.coverage(new Skill(1, "JAVA", "Java", 3, 1), 8, true);
        assertThat(column.unconfirmed()).isEqualTo(5);
        assertThat(column.below()).isEqualTo(2);
        assertThat(column.coverage()).isEqualTo(12.5);
        assertThat(column.exposure()).isEqualTo(SINGLE);
        assertThat(MatrixCalculation.coverage(new Skill(1, "JAVA", "Java", 0, 0), 8, true).exposure()).isEqualTo(ZERO);
        assertThat(MatrixCalculation.coverage(new Skill(1, "JAVA", "Java", 2, 2), 8, true).exposure()).isEqualTo(NONE);
        assertThat(MatrixCalculation.coverage(new Skill(1, "JAVA", "Java", 0, 0), 0, true).exposure()).isEqualTo(NONE);
        assertThat(MatrixCalculation.coverage(new Skill(1, "JAVA", "Java", 1, 1), 8, false).exposure()).isEqualTo(NONE);
    }

    @Test
    void escapesCsvWithoutFlatteningMultilineFields() {
        assertThat(MatrixCsv.cell("  =1+2")).isEqualTo("\"'  =1+2\"");
        assertThat(MatrixCsv.cell("\t@SUM(1,2)")).isEqualTo("\"'\t@SUM(1,2)\"");
        assertThat(MatrixCsv.cell("A, \"B\"\r\nC")).isEqualTo("\"A, \"\"B\"\"\r\nC\"");
        assertThat(MatrixCsv.cell(null)).isEqualTo("\"\"");
    }
}
