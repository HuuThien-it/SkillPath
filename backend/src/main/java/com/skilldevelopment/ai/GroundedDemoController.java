package com.skilldevelopment.ai;

import java.io.IOException;
import java.util.List;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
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

/** Optional synthetic-only generation. Local references remain separate. */
@RestController
@RequestMapping("/api/ai/knowledge")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
public class GroundedDemoController {
    private final GeminiCopilotService gemini;
    private final GroundedDemoPolicy policy;
    private final boolean enabled;
    private static final Set<String> ROLES = Set.of("ADMIN", "HR", "MANAGER", "EMPLOYEE");
    public GroundedDemoController(GeminiCopilotService gemini,
                                  @Value("${SKILLPATH_AI_GROUNDED_DEMO_ENABLED:false}") boolean enabled) throws IOException {
        this.gemini = gemini; this.enabled = enabled;
        this.policy = new GroundedDemoPolicy(KnowledgeBase.load());
    }
    public record DemoRequest(String question, boolean confirmed) { }
    public record DemoResponse(String status, String notice, String answer, List<GroundedDemoPolicy.Source> sources) { }
    @PostMapping("/demo-answer")
    public ResponseEntity<DemoResponse> answer(@AuthenticationPrincipal Jwt jwt, @RequestBody DemoRequest request) {
        String role = jwt == null ? null : jwt.getClaimAsString("role");
        if (role == null || !ROLES.contains(role)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "DEMO_FORBIDDEN");
        if (!enabled) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "GROUNDED_DEMO_DISABLED");
        if (request == null || !request.confirmed() || request.question() == null || request.question().isBlank() || request.question().length() > KnowledgeRetriever.MAX_QUERY)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "DEMO_INVALID_REQUEST");
        var selected = policy.select(role, request.question());
        if (selected.isEmpty()) return response(new DemoResponse("NO_ANSWER", "Chưa có ví dụ giả lập được phép gửi cho câu hỏi này. Hãy sử dụng tra cứu cục bộ.", "", List.of()));
        if (!gemini.chatEnabled()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "DEMO_PROVIDER_DISABLED");
        var demo = selected.orElseThrow();
        var buffer = new StringBuilder();
        try {
            // Reuse provider budget and concurrency. No shared preset cache, raw question or local article content.
            gemini.streamChat(demo.contents(), delta -> {
                if ((long) buffer.length() + delta.length() > GroundedDemoPolicy.MAX_ANSWER) throw new IOException("DEMO_ANSWER_LIMIT");
                buffer.append(delta);
            });
            String answer = GroundedDemoPolicy.validateAnswer(buffer.toString());
            return response(new DemoResponse("DEMO_ANSWER", "AI giải thích ví dụ giả lập, chưa xác minh tính đúng của câu trả lời. Không phải quy tắc nghiệp vụ SkillPath hoặc dữ liệu nhân viên.", answer, List.of(demo.source())));
        } catch (IOException | IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "DEMO_INCOMPLETE_ANSWER");
        }
    }
    private static ResponseEntity<DemoResponse> response(DemoResponse result) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }
}
