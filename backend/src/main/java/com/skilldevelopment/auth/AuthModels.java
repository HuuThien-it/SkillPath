package com.skilldevelopment.auth;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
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

    public record UpdateUserRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName) {
        public UpdateUserRequest {
            if (fullName != null) fullName = fullName.strip();
        }
    }

    public record UpdateUserRole(@NotNull UserRole role) { }

    public record AdminUserDto(Long id, String username, String fullName, UserRole role, boolean active,
                               Long departmentId) {
        public static AdminUserDto from(UserAccount account) {
            return new AdminUserDto(account.getId(), account.getUsername(), account.getFullName(), account.getRole(),
                    account.isActive(), account.getDepartmentId());
        }
    }

    public record UserPage(List<AdminUserDto> items, int page, int size, long totalElements, int totalPages) { }

    public record CreateUserRequest(
            @NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,50}", message = "Tên đăng nhập: 3-50 ký tự, chỉ dùng chữ, số, dấu chấm, gạch ngang hoặc gạch dưới") String username,
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotNull UserRole role) {
        public CreateUserRequest {
            if (fullName != null) fullName = fullName.strip();
        }
    }
}
