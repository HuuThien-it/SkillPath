package com.skilldevelopment.auth;

import java.util.List;
import java.util.Locale;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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

    public UserAdminController(UserAccountRepository repository, PasswordEncoder encoder,
                               AccountStatusService accountStatus) {
        this.repository = repository;
        this.encoder = encoder;
        this.accountStatus = accountStatus;
    }

    @PutMapping("/{id}/status")
    public UserDto updateStatus(@PathVariable long id, @Valid @RequestBody UpdateAccountStatus change,
                                @AuthenticationPrincipal Jwt token) {
        return accountStatus.update(id, change.active(), token.getSubject());
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<UserDto> list() {
        return repository.findAllByOrderByIdAsc().stream().map(UserDto::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UserDto create(@Valid @RequestBody CreateUserRequest request) {
        String username = request.username().trim().toLowerCase(Locale.ROOT);
        if (repository.existsByUsernameIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại");
        }
        UserAccount user = new UserAccount(username, encoder.encode(request.password()),
                request.fullName().trim(), request.role());
        return UserDto.from(repository.saveAndFlush(user));
    }
}
