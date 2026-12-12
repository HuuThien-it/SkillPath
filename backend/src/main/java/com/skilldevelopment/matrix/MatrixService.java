package com.skilldevelopment.matrix;

import static com.skilldevelopment.matrix.MatrixModels.*;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MatrixService {
    static final int COLUMNS = 30;
    static final int MAX_SKILLS = 500;
    static final int EXPORT_ROWS = 5000;
    static final int EXPORT_CELLS = 100000;
    private static final Set<String> ROLES = Set.of("ADMIN", "HR", "MANAGER");

    private final MatrixRepository repository;

    MatrixService(MatrixRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Options options(String username, String role) {
        return repository.options(scope(username, role, new Filter(null, null, null, null, null, null, null, null, null)));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Object matrix(String username, String role, Filter filter, int page, int size, int skillPage,
                         boolean positionRows) {
        MatrixRepository.Scope scope = scope(username, role, filter);
        if (positionRows && !"ADMIN".equals(role) && size > 25) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chế độ theo vị trí hỗ trợ tối đa 25 nhân viên/trang.");
        }
        long headcount = repository.headcount(scope);
        List<Column> columns = columns(scope, headcount);
        long met = columns.stream().mapToLong(Column::met).sum();
        long pairs = headcount * columns.size();
        List<Column> shortages = columns.stream().filter(c -> headcount > 0 && c.met() < headcount)
                .sorted(Comparator.comparingLong(Column::met)).limit(10).toList();
        Summary summary = new Summary(headcount, columns.size(), met, pairs, MatrixCalculation.percent(met, pairs),
                countExposure(columns, Exposure.ZERO), countExposure(columns, Exposure.SINGLE),
                filter.threshold(), shortages, repository.insights(scope));
        List<Column> visible = columns.stream().skip((long) skillPage * COLUMNS).limit(COLUMNS).toList();
        Page skills = new Page(skillPage, COLUMNS, columns.size());
        if ("ADMIN".equals(role)) return new Aggregate(summary, skills, visible);

        List<Employee> employees = repository.employees(scope, (long) page * size, size);
        List<Long> ids = employees.stream().map(Employee::id).toList();
        var levels = levels(ids, visible);
        Map<Long, List<Requirement>> requirements = positionRows
                ? repository.requirements(scope, ids).stream().collect(Collectors.groupingBy(
                        MatrixRepository.EmployeeRequirement::employeeId,
                        Collectors.mapping(MatrixRepository.EmployeeRequirement::requirement, Collectors.toList())))
                : Map.of();
        List<Row> rows = employees.stream().map(e -> {
            List<Requirement> required = requirements.getOrDefault(e.id(), List.of());
            long achieved = required.stream().filter(r -> r.gap() == 0).count();
            return new Row(e.id(), e.name(), e.department(), e.position(), levels.getOrDefault(e.id(), Map.of()),
                    required, MatrixCalculation.percent(achieved, required.size()));
        }).toList();
        return new Matrix(summary, new Page(page, size, headcount), skills, visible, rows);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public String export(String username, String role, Filter filter) {
        MatrixRepository.Scope scope = scope(username, role, filter);
        long headcount = repository.headcount(scope);
        List<Column> columns = columns(scope, headcount);
        if ("ADMIN".equals(role)) return MatrixCsv.aggregate(columns, headcount, filter.threshold());

        if (headcount > EXPORT_ROWS || headcount * columns.size() > EXPORT_CELLS) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                    "Xuất tối đa 5.000 nhân viên và 100.000 ô. Hãy thu hẹp bộ lọc.");
        }
        List<Employee> employees = repository.employees(scope, 0, EXPORT_ROWS);
        return MatrixCsv.detail(employees, columns, levels(employees.stream().map(Employee::id).toList(), columns));
    }

    private MatrixRepository.Scope scope(String username, String role, Filter filter) {
        Long id = role != null && ROLES.contains(role) ? repository.actor(username, role) : null;
        if (id == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if ("ADMIN".equals(role) && (!filter.employee().isEmpty() || filter.holdersOf() != null || filter.belowTarget())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bộ lọc theo nhân viên chỉ dành cho HR và Manager.");
        }
        if (filter.belowTarget() && filter.holdersOf() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chọn kỹ năng để lọc người chưa đạt.");
        }
        if (filter.holdersOf() != null && !repository.activeSkill(filter.holdersOf())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy kỹ năng đang hoạt động.");
        }
        return new MatrixRepository.Scope(id, role, filter);
    }

    private List<Column> columns(MatrixRepository.Scope scope, long headcount) {
        List<Skill> skills = repository.skills(scope, MAX_SKILLS + 1);
        if (skills.size() > MAX_SKILLS) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                "Chọn tối đa 500 kỹ năng trong một phạm vi phân tích.");
        return skills.stream().map(s -> MatrixCalculation.coverage(s, headcount,
                scope.filter().explicitSkills())).toList();
    }

    private Map<Long, Map<Long, Integer>> levels(List<Long> employees, List<Column> columns) {
        Map<Long, Map<Long, Integer>> levels = new HashMap<>();
        for (Level level : repository.levels(employees, columns.stream().map(Column::id).toList())) {
            levels.computeIfAbsent(level.employeeId(), ignored -> new HashMap<>()).put(level.skillId(), level.level());
        }
        return levels;
    }

    private static long countExposure(List<Column> columns, Exposure exposure) {
        return columns.stream().filter(c -> c.exposure() == exposure).count();
    }
}
