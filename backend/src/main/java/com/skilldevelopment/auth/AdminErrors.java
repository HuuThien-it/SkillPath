package com.skilldevelopment.auth;

import com.skilldevelopment.admin.AdminAuditController;
import com.skilldevelopment.approval.ManagerAssignmentController;
import com.skilldevelopment.department.DepartmentController;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(assignableTypes = {UserAdminController.class, DepartmentController.class,
        ManagerAssignmentController.class, AdminAuditController.class})
class AdminErrors {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> requestError(ResponseStatusException error) {
        String reason = error.getReason();
        return ResponseEntity.status(error.getStatusCode())
                .body(Map.of("message", reason == null ? "Không thể thực hiện yêu cầu" : reason));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> invalidBody(MethodArgumentNotValidException error) {
        String field = error.getFieldError() == null ? "" : error.getFieldError().getField();
        String message = switch (field) {
            case "username" -> "Tên đăng nhập phải có 3–50 ký tự hợp lệ";
            case "fullName" -> "Họ và tên phải có 2–120 ký tự";
            case "password" -> "Mật khẩu phải có 8–72 ký tự và tối đa 72 byte UTF-8";
            case "name" -> "Tên phòng ban phải có 2–120 ký tự";
            case "code" -> "Mã phòng ban phải có 2–30 ký tự hợp lệ";
            default -> "Kiểm tra các trường bắt buộc";
        };
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    @ExceptionHandler({HandlerMethodValidationException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class})
    ResponseEntity<Map<String, String>> invalidRequest() {
        return ResponseEntity.badRequest().body(Map.of("message", "Tham số hoặc dữ liệu gửi lên không hợp lệ"));
    }
}
