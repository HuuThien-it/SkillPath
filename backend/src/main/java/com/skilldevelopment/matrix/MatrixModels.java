package com.skilldevelopment.matrix;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

public final class MatrixModels {
    private MatrixModels() { }

    public enum Category { TECHNICAL, SOFT }
    public enum Exposure { NONE, ZERO, SINGLE }

    public record Filter(@Size(max = 150) String employee, @Size(max = 120) String department,
                         @Size(max = 120) String position, Category category, @Size(max = 150) String skill,
                         @Size(max = 100) List<@Positive Long> skillIds,
                         @Min(1) @Max(5) Integer threshold, @Positive Long holdersOf, Boolean belowTarget) {
        public Filter {
            employee = clean(employee);
            department = clean(department);
            position = clean(position);
            skill = clean(skill);
            skillIds = skillIds == null ? List.of() : List.copyOf(skillIds);
            threshold = threshold == null ? 3 : threshold;
            belowTarget = Boolean.TRUE.equals(belowTarget);
        }

        private static String clean(String value) { return value == null ? "" : value.strip(); }
        boolean explicitSkills() { return !skill.isEmpty() || !skillIds.isEmpty() || category != null; }
    }

    public record Options(List<String> departments, List<String> positions) { }
    public record Employee(long id, String name, String department, String position) { }
    public record Level(long employeeId, long skillId, int level) { }
    public record Skill(long id, String code, String name, long confirmed, long met) { }
    public record Column(long id, String code, String name, long met, long below, long unconfirmed,
                         Double coverage, Exposure exposure) { }
    public record Requirement(long skillId, String name, int requiredLevel, Integer officialLevel, int gap) { }
    public record PositionCount(long employees, long needsDevelopment, long met, long required,
                                Double coverage) { }
    public record DepartmentNeed(String department, long employees, long needsDevelopment, long missingLevels) { }
    public record TrainingSkill(long skillId, String name, long employees, long missingLevels) { }
    public record Course(long id, String title, String skill) { }
    public record PositionInsights(PositionCount coverage, List<DepartmentNeed> departments,
                                   List<TrainingSkill> skills, List<Course> courses) { }
    public record Summary(long employees, int skills, long met, long pairs, Double coverage,
                          long zero, long single, int threshold, List<Column> shortages, PositionInsights position) { }
    public record Row(long id, String name, String department, String position, Map<Long, Integer> levels,
                      List<Requirement> requirements, Double positionCoverage) { }
    public record Page(int index, int size, long total) { }
    public record Matrix(Summary summary, Page employeePage, Page skillPage, List<Column> columns, List<Row> rows) { }
    public record Aggregate(Summary summary, Page skillPage, List<Column> columns) { }
}
