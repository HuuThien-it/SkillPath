package com.skilldevelopment.people;

import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PeopleSearchService {
    public record Criteria(@Size(max=120) String name, @Size(max=120) String department,
                           @Size(max=120) String position, @Positive Long skillId, @Min(1) @Max(5) Integer minLevel,
                           @Size(max=150) String certificate, @Size(max=150) String project,
                           @Size(max=150) String technology, @Positive Long projectSkillId) {
        Criteria normalized() {
            return new Criteria(trim(name), trim(department), trim(position), skillId, minLevel == null ? 1 : minLevel,
                    trim(certificate), trim(project), trim(technology), projectSkillId);
        }
    }

    public record Match(long employeeId, String fullName, String skillName, int level, boolean certificateMatched,
                        String department, String position) { }
    public record Page(List<Match> items, long total, int page, int size) { }
    public record Saved(long id, String label, Criteria criteria) { }

    private static final int MAX_EXPORT = 5000;
    private final PeopleSearchRepository repository;

    public PeopleSearchService(PeopleSearchRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page search(String username, String role, Criteria filters, int page, int size) {
        Criteria criteria = filters.normalized();
        return new Page(repository.find(username, role, criteria, (long) page * size, size),
                repository.count(username, role, criteria), page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public String export(String username, String role, Criteria filters) {
        var rows = repository.find(username, role, filters.normalized(), 0, MAX_EXPORT + 1);
        if (rows.size() > MAX_EXPORT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hãy thu hẹp bộ lọc xuống tối đa 5.000 kết quả.");
        }
        var csv = new StringBuilder("\uFEFFMã nhân viên,Họ tên,Phòng ban,Vị trí,Kỹ năng,Cấp độ\r\n");
        for (Match row : rows) {
            csv.append(row.employeeId()).append(',').append(csvCell(row.fullName())).append(',')
                    .append(csvCell(row.department())).append(',').append(csvCell(row.position())).append(',')
                    .append(csvCell(row.skillName())).append(',').append(row.level() == 0 ? "" : row.level())
                    .append("\r\n");
        }
        return csv.toString();
    }

    List<Saved> saved(String username, int page) { return repository.saved(username, page); }

    void save(String username, String label, Criteria filters) { repository.save(username, label.strip(), filters.normalized()); }

    void delete(String username, long id) {
        if (!repository.delete(username, id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    static String csvCell(String value) {
        if (value == null) return "\"\"";
        String text = value.replace('\r', ' ').replace('\n', ' ').replace('\t', ' ');
        int first = text.codePoints().filter(c -> !Character.isWhitespace(c) && !Character.isSpaceChar(c) && c != 0xfeff)
                .findFirst().orElse(-1);
        if (first == '=' || first == '+' || first == '-' || first == '@'
                || first == '＝' || first == '＋' || first == '－' || first == '＠') text = "'" + text;
        return "\"" + text.replace("\"", "\"\"") + "\"";
    }

    private static String trim(String value) { return value == null ? "" : value.strip(); }
}
