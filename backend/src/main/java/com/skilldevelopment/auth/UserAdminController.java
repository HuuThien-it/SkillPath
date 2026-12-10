package com.skilldevelopment.auth;

import com.skilldevelopment.admin.AdminActivityRecorder;
import static com.skilldevelopment.admin.AdminActivityRecorder.AccountAction.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.skilldevelopment.auth.AuthModels.*;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserAdminController {
    private final UserAccountRepository repository;
    private final PasswordEncoder encoder;
    private final AccountStatusService accountStatus;
    private final AdminAccounts adminAccounts;
    private final JdbcTemplate jdbc;
    private final AdminActivityRecorder activity;

    public UserAdminController(UserAccountRepository repository, PasswordEncoder encoder,
                               AccountStatusService accountStatus, AdminAccounts adminAccounts, JdbcTemplate jdbc,
                               AdminActivityRecorder activity) {
        this.repository = repository;
        this.encoder = encoder;
        this.accountStatus = accountStatus;
        this.adminAccounts = adminAccounts;
        this.jdbc = jdbc;
        this.activity = activity;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<AdminUserDto> list() {
        return repository.findAllByOrderByIdAsc().stream().map(AdminUserDto::from).toList();
    }

    @GetMapping("/search")
    @Transactional(readOnly = true)
    public UserPage search(@RequestParam(defaultValue = "") @Size(max = 120) String q,
                           @RequestParam(required = false) UserRole role,
                           @RequestParam(required = false) Boolean active,
                           @RequestParam(defaultValue = "0") @Min(0) @Max(1_000_000) int page,
                           @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        String term = q.strip().toLowerCase(Locale.ROOT);
        Specification<UserAccount> filters = Specification.unrestricted();
        if (!term.isEmpty()) {
            filters = filters.and((user, query, cb) -> cb.or(
                    cb.gt(cb.locate(cb.lower(user.get("username")), term), 0),
                    cb.gt(cb.locate(cb.lower(user.get("fullName")), term), 0)));
        }
        if (role != null) filters = filters.and((user, query, cb) -> cb.equal(user.get("role"), role));
        if (active != null) filters = filters.and((user, query, cb) -> cb.equal(user.get("active"), active));

        var results = repository.findAll(filters, PageRequest.of(page, size, Sort.by("id")));
        return new UserPage(results.map(AdminUserDto::from).getContent(), page, size,
                results.getTotalElements(), results.getTotalPages());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public AdminUserDto create(@Valid @RequestBody CreateUserRequest request, @AuthenticationPrincipal Jwt token) {
        String username = request.username().toLowerCase(Locale.ROOT);
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu vượt quá 72 byte UTF-8");
        }
        String passwordHash = encoder.encode(request.password());
        UserAccount actor = adminAccounts.lock(token).actor();
        if (repository.existsByUsernameIgnoreCase(username)) throw duplicateUsername();
        UserAccount user = new UserAccount(username, passwordHash, request.fullName().strip(), request.role());
        try {
            repository.saveAndFlush(user);
        } catch (DataIntegrityViolationException exception) {
            throw duplicateUsername();
        }
        activity.account(ACCOUNT_CREATED, actor, user, null, user.getFullName() + " · " + user.getRole().name());
        return AdminUserDto.from(user);
    }

    @PutMapping("/{id}")
    @Transactional
    public AdminUserDto update(@PathVariable long id, @Valid @RequestBody UpdateUserRequest change,
                               @AuthenticationPrincipal Jwt token) {
        var locked = adminAccounts.lock(token, id);
        UserAccount target = locked.require(id);
        String previous = target.getFullName();
        if (!previous.equals(change.fullName())) {
            target.rename(change.fullName());
            activity.account(ACCOUNT_UPDATED, locked.actor(), target, previous, target.getFullName());
        }
        return AdminUserDto.from(target);
    }

    @PutMapping("/{id}/status")
    public UserDto updateStatus(@PathVariable long id, @Valid @RequestBody UpdateAccountStatus change,
                                @AuthenticationPrincipal Jwt token) {
        return accountStatus.update(id, change.active(), token);
    }

    @PutMapping("/{id}/role")
    @Transactional
    public AdminUserDto updateRole(@PathVariable long id, @Valid @RequestBody UpdateUserRole change,
                                   @AuthenticationPrincipal Jwt token) {
        var locked = adminAccounts.lock(token, id);
        UserAccount target = locked.require(id);
        UserRole previous = target.getRole();
        if (locked.actor().getId().equals(target.getId()) && previous != change.role()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể tự thay đổi vai trò Admin");
        }
        // A role or status change on another Admin must leave the locked actor active as Admin.
        if (target.changeRole(change.role())) {
            jdbc.update("""
                    INSERT INTO account_role_audit (actor_id, account_id, previous_role, new_role, changed_at)
                    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                    """, locked.actor().getId(), id, previous.name(), change.role().name());
        }
        return AdminUserDto.from(target);
    }

    @PostMapping("/{id}/sessions/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void revokeSessions(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        var locked = adminAccounts.lock(token, id);
        UserAccount target = locked.require(id);
        if (locked.actor().getId().equals(target.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể thu hồi phiên của chính tài khoản Admin đang thao tác");
        }
        long previous = target.getSessionVersion();
        long generation = target.revokeSessions();
        activity.account(SESSIONS_REVOKED, locked.actor(), target, Long.toString(previous), Long.toString(generation));
    }

    private ResponseStatusException duplicateUsername() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại");
    }
}
