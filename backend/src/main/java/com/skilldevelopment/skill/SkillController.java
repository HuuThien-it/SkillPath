package com.skilldevelopment.skill;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/skills")
public class SkillController {
    private final SkillService service;
    private final boolean demoWritesEnabled;

    public SkillController(SkillService service,
                           @Value("${app.demo-write-enabled:false}") boolean demoWritesEnabled) {
        this.service = service;
        this.demoWritesEnabled = demoWritesEnabled;
    }

    @GetMapping
    public List<SkillResponse> list() {
        return service.findActive();
    }

    @GetMapping("/capabilities")
    public Map<String, Boolean> capabilities() {
        return Map.of("demoWritesEnabled", demoWritesEnabled);
    }
}
