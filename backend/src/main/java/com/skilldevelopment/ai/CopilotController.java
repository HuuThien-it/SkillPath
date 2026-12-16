package com.skilldevelopment.ai;

import java.util.List;
import java.util.Map;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.json.JsonMapper;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/ai/copilot")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
public class CopilotController {
    private final GeminiCopilotService gemini;
    CopilotController(GeminiCopilotService gemini) { this.gemini = gemini; }
    public record Topic(String id, String label, String question) { }
    public record Catalog(boolean ready, String model, String mode, List<Topic> topics, boolean chatEnabled) { }
    public record ChatRequest(String question, List<CopilotChatPolicy.Turn> history, Boolean confirmed) { }
    public record Request(String topicId, Boolean refresh) { }
    public record Answer(String answer, String model, String mode, boolean cached, long elapsedMs) { }

    @GetMapping
    public ResponseEntity<Catalog> catalog(@AuthenticationPrincipal Jwt jwt) {
        var topics = CopilotCatalog.forRole(role(jwt)).stream()
            .map(t -> new Topic(t.id(), t.label(), t.question())).toList();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new Catalog(gemini.ready(), gemini.model(), "DEMO_PRESETS", topics, gemini.chatEnabled()));
    }
    @PostMapping("/ask")
    public ResponseEntity<Answer> ask(@AuthenticationPrincipal Jwt jwt, @RequestBody Request request) {
        if (request == null || request.topicId() == null || request.topicId().length() > 60)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_TOPIC");
        var topic = CopilotCatalog.find(role(jwt), request.topicId());
        if (topic == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "TOPIC_NOT_ALLOWED");
        var result = gemini.answer(topic, Boolean.TRUE.equals(request.refresh()));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new Answer(result.text(), gemini.model(), "DEMO_PRESETS", result.cached(), result.elapsedMs()));
    }
    private static final JsonMapper JSON = JsonMapper.builder().build();
    @PostMapping(value = "/stream", produces = "text/event-stream")
    public void stream(@AuthenticationPrincipal Jwt jwt, @RequestBody Request request,
                       HttpServletResponse response) throws IOException {
        if (request == null || request.topicId() == null || request.topicId().length() > 60)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_TOPIC");
        var topic = CopilotCatalog.find(role(jwt), request.topicId());
        if (topic == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "TOPIC_NOT_ALLOWED");
        response.setContentType("text/event-stream;charset=UTF-8");
        response.setHeader("Cache-Control", "no-store, no-transform");
        response.setHeader("X-Accel-Buffering", "no");
        try {
            var result = gemini.stream(topic, Boolean.TRUE.equals(request.refresh()),
                text -> emit(response, Map.of("type", "delta", "text", text)));
            emit(response, Map.of("type", "done", "model", gemini.model(), "cached", result.cached(),
                "elapsedMs", result.elapsedMs(), "firstTextMs", result.firstTextMs()));
        } catch (ResponseStatusException ex) {
            if (!response.isCommitted()) {
                response.setStatus(ex.getStatusCode().value());
            }
            emit(response, Map.of("type", "error", "status", ex.getStatusCode().value()));
        }
    }
    @PostMapping(value = "/chat/stream", produces = "text/event-stream")
    public void chat(@AuthenticationPrincipal Jwt jwt, @RequestBody ChatRequest request,
                     HttpServletResponse response) throws IOException {
        if (CopilotCatalog.forRole(role(jwt)).isEmpty() || !gemini.chatEnabled())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "CHAT_DISABLED");
        final List<Map<String, Object>> contents;
        try {
            if (request == null) throw new IllegalArgumentException("INVALID_CHAT");
            contents = CopilotChatPolicy.contents(request.question(), request.history(), request.confirmed());
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_DEMO_CHAT");
        }
        response.setContentType("text/event-stream;charset=UTF-8");
        response.setHeader("Cache-Control", "no-store, no-transform");
        response.setHeader("X-Accel-Buffering", "no");
        try {
            var result = gemini.streamChat(contents, text -> emit(response, Map.of("type", "delta", "text", text)));
            emit(response, Map.of("type", "done", "model", gemini.model(), "cached", false,
                "elapsedMs", result.elapsedMs(), "firstTextMs", result.firstTextMs()));
        } catch (ResponseStatusException ex) {
            if (!response.isCommitted()) response.setStatus(ex.getStatusCode().value());
            emit(response, Map.of("type", "error", "status", ex.getStatusCode().value()));
        }
    }
    private static void emit(HttpServletResponse response, Map<String, ?> data) throws IOException {
        byte[] event = ("data: " + JSON.writeValueAsString(data) + "\n\n").getBytes(StandardCharsets.UTF_8);
        response.getOutputStream().write(event);
        response.flushBuffer();
    }
    private static String role(Jwt jwt) {
        if (jwt == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return jwt.getClaimAsString("role");
    }
}
