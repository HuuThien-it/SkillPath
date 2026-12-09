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
        Object version = token.getClaims().get("session_version");
        // Tokens from before the migration represent the initial session generation.
        String generation = version == null ? "0" : version.toString();
        return accounts.findByUsernameIgnoreCase(username)
                .filter(UserAccount::isActive)
                .filter(user -> user.getRole().name().equals(token.getClaimAsString("role")))
                .filter(user -> Long.toString(user.getSessionVersion()).equals(generation))
                .map(user -> OAuth2TokenValidatorResult.success())
                .orElseGet(AccountSessionValidator::invalid);
    }

    private static OAuth2TokenValidatorResult invalid() {
        return OAuth2TokenValidatorResult.failure(
                new OAuth2Error("invalid_token", "Account session is no longer active", null));
    }
}
