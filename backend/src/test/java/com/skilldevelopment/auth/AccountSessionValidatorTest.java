package com.skilldevelopment.auth;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AccountSessionValidatorTest {
    @Test
    void lockingThenUnlockingDoesNotRestoreEarlierGenerations() {
        UserAccountRepository repository = mock(UserAccountRepository.class);
        UserAccount account = new UserAccount("employee", "hash", "QA Employee", UserRole.EMPLOYEE);
        when(repository.findByUsernameIgnoreCase("employee")).thenReturn(Optional.of(account));
        AccountSessionValidator validator = new AccountSessionValidator(repository);
        assertThat(validator.validate(token(0)).hasErrors()).isFalse();

        assertThat(account.changeActive(false)).isTrue();
        assertThat(account.changeActive(false)).isFalse();
        assertThat(validator.validate(token(0)).hasErrors()).isTrue();

        assertThat(account.changeActive(true)).isTrue();
        assertThat(account.getSessionVersion()).isEqualTo(2);
        assertThat(validator.validate(token(0)).hasErrors()).isTrue();
        assertThat(validator.validate(token(2)).hasErrors()).isFalse();
    }

    private Jwt token(long generation) {
        return Jwt.withTokenValue("test")
                .header("alg", "HS256")
                .subject("employee")
                .claim("role", "EMPLOYEE")
                .claim("session_version", generation)
                .build();
    }
}
