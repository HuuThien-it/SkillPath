package com.skilldevelopment.auth;

import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

public class AccountSessionValidator implements OAuth2TokenValidator<Jwt> {
    private final UserAccountRepository accounts;

    public AccountSessionValidator(UserAccountRepository accounts) {
        this.accounts = accounts;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt token) {
        String username = token.getSubject();
        if (username == null || username.isBlank()) {
            return invalid();
        }
        return accounts.findByUsernameIgnoreCase(username)
                .filter(user -> matches(user, token))
                .map(user -> OAuth2TokenValidatorResult.success())
                .orElseGet(AccountSessionValidator::invalid);
    }

    static boolean matches(UserAccount user, Jwt token) {
        Object version = token.getClaims().get("session_version");
        // Tokens from before the migration represent the initial session generation.
        String generation = version == null ? "0" : version.toString();
        return user.isActive()
                && user.getRole().name().equals(token.getClaimAsString("role"))
                && Long.toString(user.getSessionVersion()).equals(generation);
    }

    private static OAuth2TokenValidatorResult invalid() {
        return OAuth2TokenValidatorResult.failure(
                new OAuth2Error("invalid_token", "Account session is no longer active", null));
    }
}
