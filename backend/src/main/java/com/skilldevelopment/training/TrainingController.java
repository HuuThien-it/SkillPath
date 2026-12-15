package com.skilldevelopment.training;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/training")
@Validated
public class TrainingController {
    private final TrainingService service;
    public TrainingController(TrainingService service) { this.service = service; }

    public record Assignment(@NotNull @Positive Long employeeId, @NotNull @Positive Long courseId,
                             LocalDate dueOn, @Size(max=500) String reason,
                             @NotNull @Size(min=2,max=12) List<@NotNull @Valid TaskDefinition> tasks) { }
    public record TaskDefinition(@NotBlank @Size(max=150) String title, @NotBlank @Size(max=500) String objective) { }
    public record TaskResult(@NotNull @PositiveOrZero Long version, @NotBlank @Size(min=20,max=2000) String result,
                             @Size(max=500) String evidenceUrl) { }
    public record TaskReview(@NotNull @PositiveOrZero Long version, @NotNull Boolean accepted, @Size(max=500) String reason) { }
    public record Progress(@NotNull @PositiveOrZero Long version, @NotNull @Min(0) @Max(100) Integer progress) { }
    public record Decision(@NotNull @PositiveOrZero Long version, @Size(max=500) String reason, @Positive Long taskId) { }

    @GetMapping("/enrollments/{id}/recognition")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public TrainingService.Recognition recognition(@AuthenticationPrincipal Jwt jwt,@PathVariable @Positive long id) {
        return service.recognition(jwt.getSubject(),jwt.getClaimAsString("role"),id);
    }
    @GetMapping("/recognition-history")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public TrainingService.RecognitionPage recognitionHistory(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required=false) @Positive Long employeeId,
            @RequestParam(defaultValue="0") @Min(0) @Max(10000) int page,
            @RequestParam(defaultValue="10") @Min(1) @Max(50) int size) {
        return service.recognitionHistory(jwt.getSubject(),jwt.getClaimAsString("role"),employeeId,page,size);
    }
    @PostMapping("/enrollments/{id}/recognition")
    @PreAuthorize("hasRole('MANAGER')")
    public TrainingService.Recognition proposeRecognition(@AuthenticationPrincipal Jwt jwt,@PathVariable @Positive long id,
            @Valid @RequestBody Decision input) {
        return service.proposeRecognition(jwt.getSubject(),id,input.version());
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
    public TrainingService.Summary summary(@AuthenticationPrincipal Jwt jwt) {
        return service.summary(jwt.getSubject(), jwt.getClaimAsString("role"));
    }

    @GetMapping("/enrollments")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public TrainingService.Page list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="") @Size(max=120) String q,
            @RequestParam(required=false) TrainingPolicy.Status status,
            @RequestParam(defaultValue="0") @Min(0) @Max(10000) int page,
            @RequestParam(defaultValue="20") @Min(1) @Max(50) int size) {
        return service.list(jwt.getSubject(), jwt.getClaimAsString("role"), q, status, page, size);
    }

    @GetMapping("/enrollments/{id}")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public TrainingService.Enrollment detail(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id) {
        return service.detail(jwt.getSubject(), jwt.getClaimAsString("role"), id);
    }

    @GetMapping("/enrollments/{id}/history")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public List<TrainingService.History> history(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @RequestParam(defaultValue="0") @Min(0) @Max(10000) int page) {
        return service.history(jwt.getSubject(), jwt.getClaimAsString("role"), id, page);
    }

    @GetMapping("/options/employees")
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public List<TrainingService.EmployeeOption> employees(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="") @Size(max=120) String q) {
        return service.employees(jwt.getSubject(), jwt.getClaimAsString("role"), q);
    }

    @GetMapping("/options/courses")
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public List<TrainingService.CourseOption> courses(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="") @Size(max=120) String q) {
        return service.courses(jwt.getSubject(), jwt.getClaimAsString("role"), q);
    }

    @PostMapping("/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public TrainingService.Enrollment assign(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Assignment input) {
        return service.assign(jwt.getSubject(), jwt.getClaimAsString("role"), input);
    }

    @PutMapping("/enrollments/{id}/progress")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public TrainingService.Enrollment progress(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @Valid @RequestBody Progress input) {
        return service.change(jwt.getSubject(), "EMPLOYEE", id, TrainingPolicy.Action.PROGRESS, input.version(), input.progress(), null, null);
    }

    @PostMapping("/enrollments/{id}/submit")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public TrainingService.Enrollment submit(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @Valid @RequestBody Decision input) {
        return service.change(jwt.getSubject(), "EMPLOYEE", id, TrainingPolicy.Action.SUBMIT, input.version(), null, input.reason(), null);
    }

    @PostMapping("/enrollments/{id}/confirm")
    @PreAuthorize("hasRole('MANAGER')")
    public TrainingService.Enrollment confirm(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @Valid @RequestBody Decision input) {
        return service.change(jwt.getSubject(), "MANAGER", id, TrainingPolicy.Action.CONFIRM, input.version(), null, input.reason(), null);
    }

    @PostMapping("/enrollments/{id}/return")
    @PreAuthorize("hasRole('MANAGER')")
    public TrainingService.Enrollment returnForCorrection(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @Valid @RequestBody Decision input) {
        return service.change(jwt.getSubject(), "MANAGER", id, TrainingPolicy.Action.RETURN, input.version(), null, input.reason(), input.taskId());
    }

    @PostMapping("/enrollments/{id}/cancel")
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public TrainingService.Enrollment cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @Valid @RequestBody Decision input) {
        return service.change(jwt.getSubject(), jwt.getClaimAsString("role"), id, TrainingPolicy.Action.CANCEL, input.version(), null, input.reason(), null);
    }

    @GetMapping("/enrollments/{id}/tasks")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public TrainingService.TaskPage tasks(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id) {
        return service.tasks(jwt.getSubject(), jwt.getClaimAsString("role"), id);
    }

    @GetMapping("/enrollments/{id}/tasks/{taskId}/history")
    @PreAuthorize("hasAnyRole('HR','MANAGER','EMPLOYEE')")
    public List<TrainingService.TaskEvent> taskHistory(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @PathVariable @Positive long taskId, @RequestParam(defaultValue="0") @Min(0) @Max(10000) int page) {
        return service.taskHistory(jwt.getSubject(), jwt.getClaimAsString("role"), id, taskId, page);
    }

    @PutMapping("/enrollments/{id}/tasks/{taskId}/result")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public TrainingService.Enrollment taskResult(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @PathVariable @Positive long taskId, @Valid @RequestBody TaskResult input) {
        return service.taskResult(jwt.getSubject(), id, taskId, input);
    }

    @PostMapping("/enrollments/{id}/tasks/{taskId}/review")
    @PreAuthorize("hasRole('MANAGER')")
    public TrainingService.Enrollment taskReview(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
            @PathVariable @Positive long taskId, @Valid @RequestBody TaskReview input) {
        return service.taskReview(jwt.getSubject(), id, taskId, input);
    }
}
