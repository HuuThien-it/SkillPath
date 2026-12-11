package com.skilldevelopment.approval;

import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.auth.UserRole;
import com.skilldevelopment.profile.EmployeeSkillRepository;
import com.skilldevelopment.profile.SkillUpdateRequest;
import com.skilldevelopment.profile.SkillUpdateRequestRepository;
import java.util.Optional;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.Mockito.*;

class ManagerScopeTest {
    @ParameterizedTest
    @ValueSource(longs = {1L, 2L})
    void managerCannotReviewWhenDirectAssignmentIsOutOfScope(long recordedManagerId) {
        var users = mock(UserAccountRepository.class);
        var assignments = mock(EmployeeManagerAssignmentRepository.class);
        var requests = mock(SkillUpdateRequestRepository.class);
        var reviews = mock(SkillRequestReviewRepository.class);
        var confirmed = mock(EmployeeSkillRepository.class);
        var controller = new ApprovalController(users, assignments, requests, reviews, confirmed,
                mock(com.skilldevelopment.notification.NotificationOutbox.class), null);
        var oldManager = mock(UserAccount.class);
        var newManager = mock(UserAccount.class);
        var employee = mock(UserAccount.class);
        var request = mock(SkillUpdateRequest.class);
        var assignment = mock(EmployeeManagerAssignment.class);
        when(oldManager.isActive()).thenReturn(true);
        when(oldManager.getRole()).thenReturn(UserRole.MANAGER);
        when(oldManager.getId()).thenReturn(1L);
        when(newManager.getId()).thenReturn(recordedManagerId);
        when(employee.getId()).thenReturn(3L);
        when(request.getEmployee()).thenReturn(employee);
        when(assignment.getManager()).thenReturn(newManager);
        when(users.findByUsernameIgnoreCase("old_manager")).thenReturn(Optional.of(oldManager));
        when(requests.lockById(4L)).thenReturn(Optional.of(request));
        when(assignments.findLockedByEmployeeId(3L)).thenReturn(Optional.of(assignment));
        var jwt = Jwt.withTokenValue("qa").header("alg", "HS256").subject("old_manager").build();

        assertThatExceptionOfType(ResponseStatusException.class)
                .isThrownBy(() -> controller.reviewManager(4L,
                        new ApprovalModels.ManagerReviewRequest(true, 3, null), jwt))
                .satisfies(error -> org.assertj.core.api.Assertions.assertThat(error.getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
        verifyNoInteractions(reviews, confirmed);
        verify(requests, never()).saveAndFlush(any());
    }
}
