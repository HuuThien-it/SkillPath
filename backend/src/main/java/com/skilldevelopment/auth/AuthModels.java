package com.skilldevelopment.auth;

import jakarta.validation.constraints.*;

public final class AuthModels {
    private AuthModels() { }

    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password) { }

    public record UserDto(Long id, String username, String fullName, UserRole role, boolean active) {
        public static UserDto from(UserAccount a) {
            return new UserDto(a.getId(), a.getUsername(), a.getFullName(), a.getRole(), a.isActive());
        }
    }

    public record LoginResponse(String token, String tokenType, UserDto user) { }

    public record UpdateAccountStatus(@NotNull Boolean active) { }

    public record CreateUserRequest(
            @NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,50}", message = "Tên đăng nhập: 3-50 ký tự, chỉ dùng chữ, số, dấu chấm, gạch ngang hoặc gạch dưới") String username,
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotBlank @Size(min = 8, max = 100) String password,
            @NotNull UserRole role) { }
}
