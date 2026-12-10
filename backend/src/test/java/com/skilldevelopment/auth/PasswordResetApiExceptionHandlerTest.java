package com.skilldevelopment.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** SKILLPATH_OTP_REAL_ERROR_FIX_V3 - preserve business error statuses. */
class PasswordResetApiExceptionHandlerTest {
    private final PasswordResetApiExceptionHandler handler = new PasswordResetApiExceptionHandler();

    @Test
    void nonexistentEmailReturns404WithAccountMessage() {
        var result = handler.handle(new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Email không tồn tại trong dữ liệu SkillPath hoặc tài khoản đã bị khóa."));
        assertEquals(404, result.getStatusCode().value());
        assertEquals("Tài khoản không hợp lệ", result.getBody().get("message"));
    }

    @Test
    void wrongOtpReturns422WithExactMessage() {
        var result = handler.handle(new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Mã OTP không đúng. Còn 4 lần thử."));
        assertEquals(422, result.getStatusCode().value());
        assertEquals("Bạn đã nhập sai OTP", result.getBody().get("message"));
    }

    @Test
    void expiredOtpStays400() {
        var result = handler.handle(new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Mã OTP không tồn tại hoặc đã hết hạn. Hãy yêu cầu mã mới."));
        assertEquals(400, result.getStatusCode().value());
        assertEquals("Mã OTP không tồn tại hoặc đã hết hạn. Hãy yêu cầu mã mới.",
                result.getBody().get("message"));
    }

    @Test
    void retryLimitStays429() {
        var result = handler.handle(new ResponseStatusException(
                HttpStatus.TOO_MANY_REQUESTS, "Đã nhập sai OTP 5 lần. Hãy yêu cầu mã mới."));
        assertEquals(429, result.getStatusCode().value());
    }
}