package com.skilldevelopment.people;

import java.text.Normalizer;
import java.util.Locale;

public final class PersonSearch {
    // Query callers use the fixed alias e for the employee account and bind :person.
    public static final String PREDICATE = """
           (:person IS NULL OR REPLACE(LOWER(e.full_name) COLLATE utf8mb4_bin,'đ','d')
                COLLATE utf8mb4_0900_ai_ci LIKE :person ESCAPE '!'
             OR REPLACE(LOWER(e.username) COLLATE utf8mb4_bin,'đ','d')
                COLLATE utf8mb4_0900_ai_ci LIKE :person ESCAPE '!')
           """;

    // HQL callers use the accent-insensitive user_accounts column collation from migration 04.
    public static final String HQL_PREDICATE = """
           (:person IS NULL OR replace(lower(e.fullName),'đ','d') LIKE :person ESCAPE '!'
             OR replace(lower(e.username),'đ','d') LIKE :person ESCAPE '!')
           """;

    public static String forAlias(String alias) {
        return PREDICATE.replace("e.", alias + ".");
    }

    private PersonSearch() {}

    public static String pattern(String value) {
        if (value == null || value.isBlank()) return null;
        return "%" + Normalizer.normalize(value.strip(), Normalizer.Form.NFC).toLowerCase(Locale.ROOT)
                .replace('đ','d').replace("!","!!").replace("%","!%").replace("_","!_") + "%";
    }
}
