package com.skilldevelopment.ai;

import java.io.IOException;
import java.util.List;
import java.util.Set;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Local reference lookup, not a generated answer or employee-data search. */
@RestController
@RequestMapping("/api/ai/knowledge")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
public class KnowledgeLookupController {
    private static final Set<String> ROLES = Set.of("ADMIN", "HR", "MANAGER", "EMPLOYEE");
    private final KnowledgeRetriever retriever;

    public KnowledgeLookupController() throws IOException {
        retriever = new KnowledgeRetriever(KnowledgeBase.load());
    }

    public record LookupRequest(String question) { }
    public record Reference(String id, String title, String excerpt, String source,
                            String section, String sourceCommit, String corpusVersion) { }
    public record LookupResponse(String status, String notice, List<Reference> references) { }

    @PostMapping("/search")
    public ResponseEntity<LookupResponse> search(@AuthenticationPrincipal Jwt jwt,
                                                  @RequestBody LookupRequest request) {
        String role = jwt == null ? null : jwt.getClaimAsString("role");
        if (role == null || !ROLES.contains(role))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "KNOWLEDGE_FORBIDDEN");
        String question = request == null ? null : request.question();
        if (question == null || question.isBlank() || question.length() > KnowledgeRetriever.MAX_QUERY)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "KNOWLEDGE_INVALID_QUESTION");
        List<Reference> refs;
        try {
            refs = retriever.search(role, question, KnowledgeRetriever.MAX_RESULTS).stream()
                .map(KnowledgeRetriever.Hit::chunk)
                .map(c -> new Reference(c.id(), c.title(), c.text(), c.source(), c.section(),
                                        c.sourceCommit(), c.corpusVersion())).toList();
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "KNOWLEDGE_INVALID_QUESTION");
        }
        String notice = refs.isEmpty()
            ? "Không tìm thấy tài liệu phù hợp trong phạm vi cho phép."
            : "Đây là đoạn tài liệu tham khảo, không phải câu trả lời đã xác minh. Không chứa dữ liệu nhân viên trực tiếp.";
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new LookupResponse(refs.isEmpty() ? "NO_MATCH" : "REFERENCES", notice, refs));
    }
}
