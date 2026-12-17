package com.skilldevelopment.analytics;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Aggregate, current-position skill planning indicators, not staffing decisions. */
public final class SkillShortageDetection {
    private SkillShortageDetection() { }
    public static final String VERSION = "skill-shortage-v1";
    public enum Signal { HOLDER_COUNT_DEFICIT, GAP_WITHOUT_HOLDER_COUNT_DEFICIT }
    public record Row(long skillId,String skill,int requiredLevel,long demand,long met,long missing,
                      long holders,long holderCountDeficit,Signal signal) { }
    public record Result(String methodVersion,TeamSkillIntelligence.DataStatus dataStatus,
                         long totalUnmet,long listedUnmet,long unlistedUnmet,int sourceLimit,
                         int groupsWithHolderDeficit,int groupsWithoutHolderDeficit,List<Row> priorities) {
        public Result { priorities=List.copyOf(priorities); }
    }
    public static Result analyze(List<TalentAnalyticsController.Department> departments,
                                 List<TalentAnalyticsController.Gap> gaps) {
        var source=CompetencyGapAnalytics.analyze(departments,gaps);
        var rows=new ArrayList<Row>();
        int deficits=0;
        for(var g:source.priorities()) {
            long deficit=Math.max(0L,g.demand()-g.holders());
            // A holder count cannot be below the number of requirements already met.
            if(deficit>g.missing()) throw new IllegalArgumentException("Inconsistent holder counts");
            var signal=deficit>0?Signal.HOLDER_COUNT_DEFICIT:Signal.GAP_WITHOUT_HOLDER_COUNT_DEFICIT;
            if(deficit>0) deficits++;
            rows.add(new Row(g.skillId(),g.skill(),g.requiredLevel(),g.demand(),g.met(),g.missing(),g.holders(),deficit,signal));
        }
        rows.sort(Comparator.comparingLong(Row::holderCountDeficit).reversed()
                .thenComparing(Comparator.comparingLong(Row::missing).reversed())
                .thenComparingLong(Row::skillId)
                .thenComparing(Comparator.comparingInt(Row::requiredLevel).reversed()));
        return new Result(VERSION,source.dataStatus(),source.totalUnmet(),source.listedUnmet(),source.unlistedUnmet(),
                source.sourceLimit(),deficits,rows.size()-deficits,rows);
    }
}
