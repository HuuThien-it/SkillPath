package com.skilldevelopment.evidence;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/evidence")
public class EvidenceController {
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final long MAX_PIXELS = 20_000_000;
    private static final String METADATA =
            "e.id, e.skill_id, e.request_id, e.title, e.issuer, e.issued_on, e.media_type, e.uploaded_at, r.status AS review_status";
    private static final String ACCESS = """
            FROM skill_evidence e JOIN user_accounts owner ON owner.id=e.employee_id
            LEFT JOIN skill_update_requests r ON r.id=e.request_id
            WHERE (:role='HR' OR (:role='EMPLOYEE' AND owner.username=:actor)
              OR (:role='MANAGER' AND EXISTS (
                  SELECT 1 FROM manager_employee_scope a JOIN user_accounts m ON m.id=a.manager_id
                  WHERE a.employee_id=e.employee_id AND m.username=:actor)))
            """;
    private final JdbcClient db;

    public EvidenceController(JdbcClient db) { this.db = db; }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('EMPLOYEE')")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<Void> upload(@AuthenticationPrincipal Jwt jwt, @RequestParam long skillId,
            @RequestParam(required = false) Long requestId, @RequestParam String title,
            @RequestParam(required = false) String issuer, @RequestParam(required = false) LocalDate issuedOn,
            @RequestParam MultipartFile file) throws IOException {
        if (title.isBlank() || title.strip().length() > 150 || (issuer != null && issuer.strip().length() > 150)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên chứng chỉ hoặc tổ chức cấp không hợp lệ");
        }
        if (file.getSize() > MAX_BYTES) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        byte[] content = file.getBytes();
        String mediaType = detect(content, file.getOriginalFilename());
        if (requestId != null) pendingRequest(jwt, requestId, skillId);
        int rows = db.sql("""
                INSERT INTO skill_evidence (employee_id,skill_id,request_id,title,issuer,issued_on,media_type,content)
                SELECT u.id,s.id,:requestId,:title,:issuer,:issuedOn,:mediaType,:content
                FROM user_accounts u JOIN skills s ON s.id=:skillId
                WHERE u.username=:actor AND u.role='EMPLOYEE'
                  AND (:requestId IS NULL OR EXISTS (
                      SELECT 1 FROM skill_update_requests r
                      WHERE r.id=:requestId AND r.employee_id=u.id AND r.skill_id=s.id))
                """).param("actor", jwt.getSubject()).param("skillId", skillId).param("requestId", requestId)
                .param("title", title.strip()).param("issuer", issuer == null ? null : issuer.strip())
                .param("issuedOn", issuedOn, java.sql.Types.DATE).param("mediaType", mediaType).param("content", content).update();
        if (rows == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy kỹ năng hoặc đề xuất");
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PutMapping("/{id}/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('EMPLOYEE')")
    @org.springframework.transaction.annotation.Transactional
    public void link(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @RequestParam long requestId) {
        long skillId = db.sql("""
                SELECT e.skill_id FROM skill_evidence e JOIN user_accounts u ON u.id=e.employee_id
                WHERE e.id=:id AND u.username=:actor
                """).param("id", id).param("actor", jwt.getSubject()).query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        pendingRequest(jwt, requestId, skillId);
        int rows = db.sql("""
                UPDATE skill_evidence e JOIN user_accounts u ON u.id=e.employee_id
                SET e.request_id=:requestId WHERE e.id=:id AND u.username=:actor AND e.request_id IS NULL
                """).param("requestId", requestId).param("id", id).param("actor", jwt.getSubject()).update();
        if (rows == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Minh chứng đã được liên kết");
    }

    private void pendingRequest(Jwt jwt, long requestId, long skillId) {
        String status = db.sql("""
                SELECT r.status FROM skill_update_requests r
                WHERE r.id=:request AND r.skill_id=:skill
                  AND r.employee_id=(SELECT id FROM user_accounts WHERE username=:actor AND role='EMPLOYEE' AND active)
                FOR UPDATE
                """).param("request", requestId).param("skill", skillId).param("actor", jwt.getSubject())
                .query(String.class).optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!List.of("PENDING_MANAGER", "EVIDENCE_MANAGER", "EVIDENCE_HR").contains(status)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trạng thái đề xuất không cho phép gắn minh chứng");
        }
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('EMPLOYEE','MANAGER','HR')")
    public List<Map<String, Object>> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long requestId) {
        String role = jwt.getClaimAsString("role");
        if (!"EMPLOYEE".equals(role) && requestId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần chọn đề xuất");
        }
        return db.sql("SELECT " + METADATA + " " + ACCESS
                        + " AND (:requestId IS NULL OR e.request_id=:requestId) ORDER BY e.id DESC")
                .param("requestId", requestId).param("role", role).param("actor", jwt.getSubject()).query().listOfRows();
    }

    @GetMapping("/{id}/file")
    @PreAuthorize("hasAnyRole('EMPLOYEE','MANAGER','HR')")
    public ResponseEntity<byte[]> download(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return db.sql("SELECT e.content,e.media_type " + ACCESS + " AND e.id=:id")
                .param("role", jwt.getClaimAsString("role")).param("actor", jwt.getSubject()).param("id", id)
                .query((rs, row) -> {
                    String type = rs.getString("media_type");
                    String extension = type.substring(type.indexOf('/') + 1);
                    return ResponseEntity.ok().contentType(MediaType.parseMediaType(type))
                            .cacheControl(CacheControl.noStore()).header("X-Content-Type-Options", "nosniff")
                            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"evidence-" + id + "." + extension + "\"")
                            .body(rs.getBytes("content"));
                }).optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> tooLarge() {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(Map.of("message", "File vượt quá 5 MB"));
    }

    static String detect(byte[] content, String name) {
        if (name == null || name.contains("/") || name.indexOf(92) >= 0 || name.contains("..")
                || name.chars().anyMatch(Character::isISOControl)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên file không hợp lệ");
        }
        String lower = name.toLowerCase(java.util.Locale.ROOT);
        if (lower.endsWith(".pdf")) {
            try (var pdf = org.apache.pdfbox.Loader.loadPDF(content)) {
                if (!pdf.isEncrypted() && pdf.getNumberOfPages() > 0) return "application/pdf";
            } catch (IOException | RuntimeException ignored) {
                // Invalid, truncated or password-protected PDF.
            }
        }
        String expected = lower.endsWith(".png") ? "png" : lower.matches(".*\\.jpe?g") ? "JPEG" : "";
        if (!expected.isEmpty()) {
            try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(content))) {
                var readers = ImageIO.getImageReaders(input);
                if (readers.hasNext()) {
                    var reader = readers.next();
                    try {
                        reader.setInput(input, true, true);
                        if (reader.getFormatName().equalsIgnoreCase(expected)
                                && (long) reader.getWidth(0) * reader.getHeight(0) <= MAX_PIXELS) {
                            BufferedImage image = reader.read(0);
                            if (image != null) return "image/" + expected.toLowerCase(java.util.Locale.ROOT);
                        }
                    } finally { reader.dispose(); }
                }
            } catch (IOException | RuntimeException ignored) {
                // Invalid or truncated image.
            }
        }
        throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Nội dung file PDF, JPG hoặc PNG không hợp lệ");
    }
}
