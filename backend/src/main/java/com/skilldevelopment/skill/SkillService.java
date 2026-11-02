package com.skilldevelopment.skill;

import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SkillService {
    private final SkillRepository repository;

    public SkillService(SkillRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<SkillResponse> findActive() {
        return repository.findByActiveTrueOrderByNameAsc()
                .stream()
                .map(SkillResponse::from)
                .toList();
    }

    @Transactional
    public SkillResponse create(SkillRequest request) {
        String code = normalizeCode(request.code());
        ensureUniqueCode(code, null);
        Skill skill = new Skill();
        applyChanges(skill, code, request);
        skill.setActive(true);
        return SkillResponse.from(repository.saveAndFlush(skill));
    }

    @Transactional
    public SkillResponse update(Long id, SkillRequest request) {
        Skill skill = findActiveById(id);
        String code = normalizeCode(request.code());
        ensureUniqueCode(code, id);
        applyChanges(skill, code, request);
        return SkillResponse.from(repository.saveAndFlush(skill));
    }

    @Transactional
    public void deactivate(Long id) {
        Skill skill = findActiveById(id);
        skill.setActive(false); // Xóa mềm để giữ tham chiếu và lịch sử về sau.
        repository.save(skill);
    }

    private Skill findActiveById(Long id) {
        return repository.findById(id)
                .filter(Skill::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Kỹ năng không tồn tại hoặc đã ngừng hoạt động"));
    }

    private void ensureUniqueCode(String code, Long currentId) {
        repository.findByCodeIgnoreCase(code).ifPresent(existing -> {
            if (!existing.getId().equals(currentId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã kỹ năng đã tồn tại (kể cả kỹ năng đã ngừng hoạt động)");
            }
        });
    }

    private String normalizeCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private void applyChanges(Skill skill, String code, SkillRequest request) {
        String name = request.name().trim();
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên kỹ năng không được trống");
        }
        skill.setCode(code);
        skill.setName(name);
        skill.setCategory(request.category());
        skill.setDescription(request.description() == null || request.description().isBlank()
                ? null : request.description().trim());
    }
}
