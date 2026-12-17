package com.skilldevelopment.analytics;

import java.math.BigInteger;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;

/** Descriptive counts of current-position requirements, never individual performance scores. */
public final class TeamSkillIntelligence {
    private TeamSkillIntelligence() { }
    public static final String VERSION = "team-coverage-v1";
    public enum DataStatus { NO_EMPLOYEES, NO_FRAMEWORK, PARTIAL_FRAMEWORK, ALL_FRAMEWORKS }
    public record Metrics(long employees, long employeesWithFramework, long employeesWithoutFramework,
                          long requirements, long met, long unmet, Integer coveragePercent,
                          Integer frameworkPercent, DataStatus dataStatus) { }
    public record DepartmentMetrics(long id, String name, Metrics metrics) { }
    public record Result(String methodVersion, Metrics summary, List<DepartmentMetrics> departments) {
        public Result { departments = List.copyOf(departments); }
    }

    public static Result analyze(List<TalentAnalyticsController.Department> departments) {
        Objects.requireNonNull(departments, "departments");
        var ids = new HashSet<Long>();
        long employees=0, framework=0, required=0, met=0;
        var rows = new java.util.ArrayList<DepartmentMetrics>();
        for (var d : departments) {
            if (d == null || d.id()<0 || d.name()==null || d.name().isBlank() || !ids.add(d.id()))
                throw new IllegalArgumentException("Invalid department aggregate");
            var metrics = metrics(d.employees(),d.employeesWithFramework(),d.requirements(),d.met());
            if (metrics.employees()==0) throw new IllegalArgumentException("Empty department row");
            rows.add(new DepartmentMetrics(d.id(),d.name(),metrics));
            employees=Math.addExact(employees,metrics.employees());
            framework=Math.addExact(framework,metrics.employeesWithFramework());
            required=Math.addExact(required,metrics.requirements());
            met=Math.addExact(met,metrics.met());
        }
        return new Result(VERSION,metrics(employees,framework,required,met),rows);
    }
    private static Metrics metrics(long employees,long framework,long required,long met) {
        if (employees<0 || framework<0 || framework>employees || required<framework || met<0 || met>required
                || (framework==0 && required!=0))
            throw new IllegalArgumentException("Inconsistent competency counts");
        var status=employees==0?DataStatus.NO_EMPLOYEES:framework==0?DataStatus.NO_FRAMEWORK:
                framework<employees?DataStatus.PARTIAL_FRAMEWORK:DataStatus.ALL_FRAMEWORKS;
        return new Metrics(employees,framework,employees-framework,required,met,required-met,
                percent(met,required),percent(framework,employees),status);
    }
    private static Integer percent(long numerator,long denominator) {
        if (denominator==0) return null;
        return BigInteger.valueOf(numerator).multiply(BigInteger.valueOf(100))
                .divide(BigInteger.valueOf(denominator)).intValueExact();
    }
}
