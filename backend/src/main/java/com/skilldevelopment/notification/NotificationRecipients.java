package com.skilldevelopment.notification;

import static com.skilldevelopment.assessment.AssessmentCycles.today;

import com.skilldevelopment.staffing.StaffingProposalEligibility;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class NotificationRecipients {
    record Recipient(long recipientId, long subjectId, NotificationOutbox.Kind kind, String fullName,
                     String username, String email) {}

    private final JdbcClient db;

    NotificationRecipients(JdbcClient db) { this.db = db; }

    Recipient find(long notification) {
        return db.sql("""
                SELECT n.recipient_id,n.subject_id,n.kind,u.full_name,u.username,
                       CASE WHEN NOT EXISTS (SELECT 1 FROM user_profiles other WHERE other.user_id<>pr.user_id
                           AND LOWER(TRIM(other.email))=LOWER(TRIM(pr.email))) THEN NULLIF(TRIM(pr.email),'') END AS email
                FROM notification_outbox n
                JOIN user_accounts u ON u.id=n.recipient_id AND u.active
                LEFT JOIN user_profiles pr ON pr.user_id=u.id
                WHERE n.id=:id AND
                """ + eligibility() + " AND " + actionableSkillRequest() + """
                AND CASE n.kind
                    WHEN 'TRAIN_TASK_SUBMITTED' THEN EXISTS (
                        SELECT 1 FROM training_enrollments t JOIN training_learning_tasks task ON task.enrollment_id=t.id
                        WHERE t.id=n.subject_id AND t.employee_id=n.employee_id
                            AND t.status IN ('ASSIGNED','IN_PROGRESS') AND task.status='SUBMITTED')
                    WHEN 'TRAIN_COMPLETION_REQUEST' THEN EXISTS (
                        SELECT 1 FROM training_enrollments t WHERE t.id=n.subject_id AND t.employee_id=n.employee_id
                            AND t.status='PENDING_COMPLETION')
                    WHEN 'TRAIN_MANAGER_ASSIGNED' THEN EXISTS (
                        SELECT 1 FROM training_enrollments t WHERE t.id=n.subject_id AND t.employee_id=n.employee_id
                            AND t.status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION'))
                    WHEN 'TRAIN_ASSIGNED' THEN EXISTS (
                        SELECT 1 FROM training_enrollments t WHERE t.id=n.subject_id AND t.employee_id=n.employee_id
                            AND t.status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION'))
                    WHEN 'STAFF_PROPOSAL_CREATED' THEN
                """ + StaffingProposalEligibility.ACTIONABLE_FOR_NOTIFICATION + """
                    WHEN 'STAFF_SHORTLIST' THEN EXISTS (
                        SELECT 1 FROM staffing_proposals sp JOIN staffing_shortlist sl
                          ON sl.role_id=sp.role_id AND sl.employee_id=sp.employee_id
                        WHERE sp.id=n.subject_id AND sp.manager_id=n.recipient_id)
                    ELSE TRUE
                END
                """).param("id", notification).param("day", today())
                .param("threshold", com.skilldevelopment.position.PositionService.RECOMMENDATION_THRESHOLD_PERCENT)
                .query(Recipient.class).optional().orElse(null);
    }

    static String actionableSkillRequest() {
        return """
                CASE n.kind
                    WHEN 'SUBMITTED' THEN EXISTS (SELECT 1 FROM skill_update_requests req
                        WHERE req.id=n.subject_id AND req.employee_id=n.employee_id AND req.status='PENDING_MANAGER')
                    WHEN 'RESUBMITTED_MANAGER' THEN EXISTS (SELECT 1 FROM skill_update_requests req
                        WHERE req.id=n.subject_id AND req.employee_id=n.employee_id AND req.status='PENDING_MANAGER')
                    WHEN 'MANAGER_APPROVED' THEN EXISTS (SELECT 1 FROM skill_update_requests req
                        WHERE req.id=n.subject_id AND req.employee_id=n.employee_id AND req.status='APPROVED_MANAGER')
                    WHEN 'RESUBMITTED_HR' THEN EXISTS (SELECT 1 FROM skill_update_requests req
                        WHERE req.id=n.subject_id AND req.employee_id=n.employee_id AND req.status='APPROVED_MANAGER')
                    WHEN 'EVIDENCE_REQUESTED' THEN EXISTS (SELECT 1 FROM skill_update_requests req
                        WHERE req.id=n.subject_id AND req.employee_id=n.employee_id AND req.status IN ('EVIDENCE_MANAGER','EVIDENCE_HR'))
                    ELSE TRUE
                END
                """;
    }

    // Shared with Notification Center reads so queued content cannot outlive its scope.
    static String eligibility() {
        return """
                CASE
                    WHEN n.kind IN ('SUBMITTED','RESUBMITTED_MANAGER','STAFF_PROPOSAL_RESULT','STAFF_SHORTLIST')
                        THEN u.role='MANAGER' AND EXISTS (
                            SELECT 1 FROM manager_employee_scope ms WHERE ms.manager_id=u.id AND ms.employee_id=n.employee_id)
                    WHEN n.kind IN ('MANAGER_APPROVED','RESUBMITTED_HR','STAFF_PROPOSAL_CREATED')
                        THEN u.role='HR'
                    WHEN n.kind IN ('STAFF_ASSIGN_CREATED','STAFF_ASSIGN_UPDATED','STAFF_ASSIGN_CANCELLED','STAFF_ASSIGN_COMPLETED')
                        THEN EXISTS (SELECT 1 FROM staffing_assignments a WHERE a.id=n.subject_id AND a.employee_id=n.employee_id)
                             AND ((u.role='EMPLOYEE' AND u.id=n.employee_id) OR (u.role='MANAGER' AND EXISTS (
                                SELECT 1 FROM manager_employee_scope ms WHERE ms.manager_id=u.id AND ms.employee_id=n.employee_id)))
                    WHEN n.kind IN ('TRAIN_ASSIGNED','TRAIN_TASK_ACCEPTED','TRAIN_TASK_RETURNED','TRAIN_COMPLETED',
                                    'TRAIN_MANAGER_ASSIGNED','TRAIN_TASK_SUBMITTED','TRAIN_COMPLETION_REQUEST',
                                    'TRAIN_HR_ACTIVITY','TRAIN_HR_COMPLETED','TRAIN_CANCELLED','TRAIN_HR_CANCELLED')
                        THEN EXISTS (SELECT 1 FROM training_enrollments t WHERE t.id=n.subject_id AND t.employee_id=n.employee_id)
                            AND ((n.kind IN ('TRAIN_ASSIGNED','TRAIN_TASK_ACCEPTED','TRAIN_TASK_RETURNED','TRAIN_COMPLETED','TRAIN_CANCELLED')
                                    AND u.role='EMPLOYEE' AND u.id=n.employee_id)
                                OR (n.kind IN ('TRAIN_MANAGER_ASSIGNED','TRAIN_TASK_SUBMITTED','TRAIN_COMPLETION_REQUEST','TRAIN_CANCELLED')
                                    AND u.role='MANAGER' AND EXISTS (SELECT 1 FROM manager_employee_scope ms
                                        WHERE ms.manager_id=u.id AND ms.employee_id=n.employee_id))
                                OR (n.kind IN ('TRAIN_HR_ACTIVITY','TRAIN_HR_COMPLETED','TRAIN_HR_CANCELLED') AND u.role='HR'))
                    WHEN n.kind='CYCLE_ASSIGNED' THEN u.role='EMPLOYEE' AND u.id=n.employee_id AND EXISTS (
                        SELECT 1 FROM assessment_cycle_members cm JOIN assessment_cycles c ON c.id=cm.cycle_id
                        WHERE cm.cycle_id=n.subject_id AND cm.employee_id=n.employee_id AND :day<=c.ends_on)
                    WHEN n.kind='CYCLE_REMINDER' THEN u.role='EMPLOYEE' AND u.id=n.employee_id AND EXISTS (
                        SELECT 1 FROM assessment_cycles c WHERE c.id=n.subject_id AND :day BETWEEN c.starts_on AND c.ends_on
                            AND NOT EXISTS (SELECT 1 FROM assessment_cycle_reviews r
                                            WHERE r.cycle_id=c.id AND r.employee_id=n.employee_id))
                    WHEN n.kind='POSITION_MATCH' THEN u.role='EMPLOYEE' AND u.id=n.employee_id AND EXISTS (
                        SELECT 1 FROM job_positions p JOIN position_skill_requirements r ON r.position_id=p.id
                        LEFT JOIN employee_skills es ON es.employee_id=n.employee_id AND es.skill_id=r.skill_id
                        WHERE p.id=n.subject_id AND p.active GROUP BY p.id
                        HAVING 100 * SUM(CASE WHEN es.level>=r.required_level THEN 1 ELSE 0 END)>=:threshold*COUNT(*))
                    WHEN n.kind='ORG_MANAGER_RESPONSIBILITY' THEN u.role='MANAGER' AND u.id=n.employee_id
                    WHEN n.kind IN ('ORG_MANAGER_CHANGED','ORG_DEPARTMENT_CHANGED','SECURITY_SESSIONS_REVOKED')
                        THEN u.id=n.employee_id
                    ELSE u.role='EMPLOYEE' AND u.id=n.employee_id
                END
                """;
    }
}
