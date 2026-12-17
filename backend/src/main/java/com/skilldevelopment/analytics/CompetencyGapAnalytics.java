package com.skilldevelopment.analytics;

import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;

/** Descriptive requirement-instance gaps, not individual performance or hiring scores. */
public final class CompetencyGapAnalytics {
    private CompetencyGapAnalytics() { }
    public static final String VERSION = "competency-gap-v1";
    public record Row(long skillId,String skill,int requiredLevel,long demand,long met,long missing,
                      long holders,int coveragePercent) { }
    public record Result(String methodVersion,TeamSkillIntelligence.DataStatus dataStatus,long totalRequirements,long totalUnmet,long listedUnmet,long unlistedUnmet,
                         int sourceLimit,List<Row> priorities) {
        public Result { priorities=List.copyOf(priorities); }
    }
    private record Key(long skillId,int level) { }
    public static Result analyze(List<TalentAnalyticsController.Department> departments,
                                 List<TalentAnalyticsController.Gap> gaps) {
        var summary=TeamSkillIntelligence.analyze(departments).summary();
        if(gaps==null || gaps.size()>20) throw new IllegalArgumentException("Invalid gap list");
        var seen=new HashSet<Key>();
        var rows=new ArrayList<Row>();
        long listed=0, demand=0, met=0;
        for(var g:gaps) {
            if(g==null || g.skillId()<=0 || g.skill()==null || g.skill().isBlank()
                || g.requiredLevel()<1 || g.requiredLevel()>5 || g.demand()<=0
                || g.demand()>summary.employeesWithFramework() || g.missing()<0 || g.missing()>g.demand()
                || g.holders()<g.demand()-g.missing() || g.holders()>summary.employees()
                || !seen.add(new Key(g.skillId(),g.requiredLevel())))
                throw new IllegalArgumentException("Invalid gap aggregate");
            demand=Math.addExact(demand,g.demand());
            met=Math.addExact(met,g.demand()-g.missing());
            if(g.missing()==0) continue;
            listed=Math.addExact(listed,g.missing());
            int coverage=BigInteger.valueOf(g.demand()-g.missing()).multiply(BigInteger.valueOf(100))
                    .divide(BigInteger.valueOf(g.demand())).intValueExact();
            rows.add(new Row(g.skillId(),g.skill(),g.requiredLevel(),g.demand(),g.demand()-g.missing(),g.missing(),g.holders(),coverage));
        }
        if(demand>summary.requirements() || met>summary.met() || listed>summary.unmet())
            throw new IllegalArgumentException("Inconsistent gap totals");
        rows.sort(Comparator.comparingLong(Row::missing).reversed()
                .thenComparingLong(Row::holders).thenComparingLong(Row::skillId)
                .thenComparing(Comparator.comparingInt(Row::requiredLevel).reversed()));
        return new Result(VERSION,summary.dataStatus(),summary.requirements(),summary.unmet(),listed,summary.unmet()-listed,20,rows);
    }
}
