package com.skilldevelopment.auth;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

/** SKILLPATH_OTP_REAL_ERROR_FIX_V3
 * Return the original OTP status and a safe JSON message; do not let /error
 * turn an anonymous 404/422 into an unrelated HTTP 401.
 */
@RestControllerAdvice(assignableTypes = PasswordResetController.class)
public class PasswordResetApiExceptionHandler {
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handle(ResponseStatusException error) {
        HttpStatusCode status = error.getStatusCode();
        String message = error.getReason() == null ? "Không thể xử lý yêu cầu." : error.getReason();
        if (status.value() == 404) {
            message = "Tài khoản không hợp lệ";
        } else if ((status.value() == 400 || status.value() == 422)
                && (message.contains("Mã OTP không đúng") || message.contains("Bạn đã nhập sai OTP"))) {
            status = HttpStatus.UNPROCESSABLE_ENTITY;
            message = "Bạn đã nhập sai OTP";
        }
        return ResponseEntity.status(status).body(Map.of("message", message));
    }
}