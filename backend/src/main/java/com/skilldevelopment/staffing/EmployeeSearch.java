package com.skilldevelopment.staffing;

import com.skilldevelopment.people.PersonSearch;

// Staffing proposals search several projected fields with the same literal pattern.
final class EmployeeSearch {
    private EmployeeSearch() {}

    static String pattern(String value) { return PersonSearch.pattern(value); }
}
