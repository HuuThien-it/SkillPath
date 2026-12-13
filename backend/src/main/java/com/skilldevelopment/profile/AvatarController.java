package com.skilldevelopment.profile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/profile")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
public class AvatarController {
    private final AvatarService avatars;

    AvatarController(AvatarService avatars) {
        this.avatars = avatars;
    }

    public record ThumbnailRequest(@NotNull @Size(min = 1, max = 24) List<@NotNull @Positive Long> ids) { }

    @GetMapping("/me/avatar")
    public ResponseEntity<byte[]> own(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.IMAGE_JPEG).header("X-Content-Type-Options", "nosniff")
                .body(avatars.ownImage(jwt.getSubject()));
    }

    @PutMapping(path = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> upload(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file) {
        avatars.save(jwt.getSubject(), AvatarImage.normalize(file));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me/avatar")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt) {
        avatars.remove(jwt.getSubject());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/avatar-thumbnails")
    public ResponseEntity<List<AvatarService.Thumbnail>> thumbnails(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ThumbnailRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(avatars.thumbnails(jwt.getSubject(), request.ids()));
    }
}
