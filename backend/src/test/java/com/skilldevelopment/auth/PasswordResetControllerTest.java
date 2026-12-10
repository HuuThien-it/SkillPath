package com.skilldevelopment.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

class PasswordResetControllerTest {
    private PasswordResetController controller;

    @BeforeEach
    void setUp() {
        controller = new PasswordResetController(mock(JdbcTemplate.class), mock(PasswordEncoder.class),
                mock(JavaMailSender.class), "sender@example.com", "unit-test-secret-with-at-least-32-characters-123");
    }

    private String messageFor(String password) {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> controller.reset(new PasswordResetController.ResetInput(
                        "person@example.com", "fake-reset-token", password)));
        return ex.getReason();
    }

    @Test void rejectsTooShort() { assertTrue(messageFor("Ab3!").contains("8 đến 100")); }
    @Test void rejectsMissingUppercase() { assertTrue(messageFor("weakpass1!").contains("chữ hoa")); }
    @Test void rejectsMissingLowercase() { assertTrue(messageFor("PASSWORD1!").contains("chữ thường")); }
    @Test void rejectsMissingDigit() { assertTrue(messageFor("StrongPass!").contains("chữ số")); }
    @Test void rejectsMissingSpecial() { assertTrue(messageFor("StrongPass123").contains("đặc biệt")); }
}
