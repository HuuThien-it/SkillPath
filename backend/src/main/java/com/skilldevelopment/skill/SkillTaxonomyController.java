package com.skilldevelopment.skill;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/skill-taxonomy")
public class SkillTaxonomyController {
    public record Definition(String code, String label, String description) { }
    public record Change(@NotBlank @Size(max=120) String label, @NotNull @Size(max=500) String description) { }
    private final JdbcClient db;

    public SkillTaxonomyController(JdbcClient db) { this.db = db; }

    @GetMapping
    public List<Definition> definitions() {
        return db.sql("SELECT code,label,description FROM skill_taxonomy_descriptions ORDER BY code")
                .query((r, i) -> new Definition(r.getString(1), r.getString(2), r.getString(3))).list();
    }

    @PutMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('HR')")
    @Transactional
    public void update(@AuthenticationPrincipal Jwt jwt, @PathVariable String code, @Valid @RequestBody Change change) {
        Definition previous = db.sql("SELECT code,label,description FROM skill_taxonomy_descriptions WHERE BINARY code=:code FOR UPDATE")
                .param("code", code).query((r, i) -> new Definition(r.getString(1), r.getString(2), r.getString(3)))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        String label = change.label().strip();
        String description = change.description().strip();
        if (label.equals(previous.label()) && description.equals(previous.description())) return;
        int audit = db.sql("""
                INSERT INTO skill_taxonomy_audit (code,changed_by,old_label,new_label,old_description,new_description)
                SELECT :code,id,:oldLabel,:label,:oldDescription,:description
                FROM user_accounts WHERE username=:username AND role='HR' AND active
                """).param("code", code).param("username", jwt.getSubject()).param("oldLabel", previous.label())
                .param("oldDescription", previous.description()).param("label", label).param("description", description).update();
        if (audit != 1) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        db.sql("UPDATE skill_taxonomy_descriptions SET label=:label,description=:description WHERE code=:code")
                .param("label", label).param("description", description).param("code", code).update();
    }
}
