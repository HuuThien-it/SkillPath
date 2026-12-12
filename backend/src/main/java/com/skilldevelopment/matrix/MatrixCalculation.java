package com.skilldevelopment.matrix;

import static com.skilldevelopment.matrix.MatrixModels.*;

final class MatrixCalculation {
    private MatrixCalculation() { }

    static Double percent(long met, long total) {
        return total == 0 ? null : Math.round(10000.0 * met / total) / 100.0;
    }

    static Column coverage(Skill skill, long employees, boolean explicitSkills) {
        Exposure exposure = Exposure.NONE;
        if (explicitSkills && employees > 0 && skill.met() < 2) {
            exposure = skill.met() == 0 ? Exposure.ZERO : Exposure.SINGLE;
        }
        return new Column(skill.id(), skill.code(), skill.name(), skill.met(), skill.confirmed() - skill.met(),
                employees - skill.confirmed(), percent(skill.met(), employees), exposure);
    }
}
