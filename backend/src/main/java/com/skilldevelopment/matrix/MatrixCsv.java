package com.skilldevelopment.matrix;

import static com.skilldevelopment.matrix.MatrixModels.*;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

final class MatrixCsv {
    private MatrixCsv() { }

    static String aggregate(List<Column> columns, long employees, int threshold) {
        var csv = new StringBuilder("\uFEFFMã kỹ năng,Kỹ năng,Tổng nhân viên,Ngưỡng,Đạt,Dưới ngưỡng,Chưa xác nhận,Bao phủ (%)\r\n");
        for (Column column : columns) {
            csv.append(cell(column.code())).append(',').append(cell(column.name())).append(',')
                    .append(employees).append(',').append(threshold).append(',').append(column.met()).append(',')
                    .append(column.below()).append(',').append(column.unconfirmed()).append(',')
                    .append(Objects.toString(column.coverage(), "")).append("\r\n");
        }
        return csv.toString();
    }

    static String detail(List<Employee> employees, List<Column> columns, Map<Long, Map<Long, Integer>> levels) {
        var csv = new StringBuilder("\uFEFFMã nhân viên,Họ tên,Phòng ban,Vị trí");
        for (Column column : columns) csv.append(',').append(cell(column.code() + " · " + column.name()));
        csv.append("\r\n");
        for (Employee employee : employees) {
            csv.append(employee.id()).append(',').append(cell(employee.name())).append(',')
                    .append(cell(employee.department())).append(',').append(cell(employee.position()));
            Map<Long, Integer> row = levels.getOrDefault(employee.id(), Map.of());
            for (Column column : columns) csv.append(',').append(Objects.toString(row.get(column.id()), ""));
            csv.append("\r\n");
        }
        return csv.toString();
    }

    // Preserve line breaks inside quotes. Inspect whitespace and formula prefixes before escaping.
    static String cell(String value) {
        if (value == null) return "\"\"";
        int first = value.codePoints().filter(c -> !Character.isWhitespace(c) && !Character.isSpaceChar(c)
                && !Character.isISOControl(c) && c != 0xfeff).findFirst().orElse(-1);
        if (!value.isEmpty() && (Character.isISOControl(value.codePointAt(0))
                || "=+-@＝＋－＠".indexOf(first) >= 0)) value = "'" + value;
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }
}
