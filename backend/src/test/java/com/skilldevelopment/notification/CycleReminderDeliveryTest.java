package com.skilldevelopment.notification;

import static com.skilldevelopment.assessment.AssessmentCycles.today;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.LocalDate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

class CycleReminderDeliveryTest {
    private EmbeddedDatabase database;
    private JdbcClient db;
    private JavaMailSender sender;
    private NotificationWorker worker;

    @BeforeEach
    void setUp() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2).build();
        db = JdbcClient.create(database);
        db.sql("SET MODE MySQL").update();
        db.sql("""
                CREATE TABLE notification_outbox (
                    transport VARCHAR(10) NOT NULL DEFAULT 'LEGACY',
                    id BIGINT PRIMARY KEY, kind VARCHAR(30), recipient_id BIGINT, employee_id BIGINT,
                    subject_id BIGINT, status VARCHAR(12), attempts INT, available_at TIMESTAMP,
                    lease_until TIMESTAMP, processed_at TIMESTAMP
                )
                """).update();
        db.sql("""
                CREATE TABLE notification_delivery_errors (notification_id BIGINT, attempt INT, error_code VARCHAR(30))
                """).update();
        db.sql("CREATE TABLE user_accounts (id BIGINT PRIMARY KEY, active BOOLEAN, role VARCHAR(16), username VARCHAR(50))").update();
        db.sql("CREATE TABLE user_profiles (user_id BIGINT, email VARCHAR(160))").update();
        db.sql("CREATE TABLE assessment_cycles (id BIGINT PRIMARY KEY, starts_on DATE, ends_on DATE)").update();
        db.sql("CREATE TABLE assessment_cycle_reviews (cycle_id BIGINT, employee_id BIGINT)").update();
        db.sql("CREATE TABLE job_positions (id BIGINT PRIMARY KEY, active BOOLEAN)").update();
        db.sql("""
                CREATE TABLE position_skill_requirements (position_id BIGINT, skill_id BIGINT, required_level INT)
                """).update();
        db.sql("CREATE TABLE employee_skills (employee_id BIGINT, skill_id BIGINT, level INT)").update();
        db.sql("CREATE TABLE skill_update_requests (id BIGINT PRIMARY KEY, employee_id BIGINT, status VARCHAR(32))").update();
        db.sql("CREATE TABLE manager_employee_scope (manager_id BIGINT, employee_id BIGINT)").update();
        db.sql("INSERT INTO user_accounts VALUES (1, TRUE, 'EMPLOYEE', 'qa_employee')").update();
        db.sql("INSERT INTO user_profiles VALUES (1, 'employee@skillpath.qa')").update();
        sender = mock(JavaMailSender.class);
        worker = new NotificationWorker(new NotificationDelivery(db), sender, "sender@skillpath.invalid",
                new WorkflowEmailAddressPolicy("employee@skillpath.qa"));
    }

    @AfterEach
    void closeDatabase() {
        database.shutdown();
    }

    @Test
    void skipsAQueuedManagerApprovalEmailAfterHrFinalizesTheRequest() {
        db.sql("UPDATE user_accounts SET role='HR' WHERE id=1").update();
        db.sql("INSERT INTO skill_update_requests VALUES (10,2,'CONFIRMED_HR')").update();
        db.sql("""
                INSERT INTO notification_outbox (id,kind,recipient_id,employee_id,subject_id,status,attempts,available_at)
                VALUES (100,'MANAGER_APPROVED',1,2,10,'PENDING',0,CURRENT_TIMESTAMP(6))
                """).update();

        assertSkipped();
    }

    @Test
    void sendsOnLastDayOfAnOpenCycle() {
        var day = today();
        outbox(day.minusDays(7), day, day.minusDays(1), 0);

        worker.process();

        verify(sender).send(argThat((SimpleMailMessage message) ->
                "employee@skillpath.qa".equals(message.getTo()[0])));
        assertEquals("SENT", status());
    }

    @Test
    void blocksWorkflowEmailWhenAddressIsNotExactlyAllowed() {
        var day = today();
        outbox(day.minusDays(1), day.plusDays(1), day.minusDays(1), 0);
        db.sql("UPDATE user_profiles SET email='other@skillpath.qa' WHERE user_id=1").update();
        worker.process();
        verifyNoInteractions(sender);
        assertEquals("SKIPPED", status());
        assertEquals("OUTSIDE_WORKFLOW_ALLOWLIST",
                db.sql("SELECT error_code FROM notification_delivery_errors").query(String.class).single());
    }

    @Test
    void skipsCycleThatClosedYesterday() {
        var day = today();
        outbox(day.minusDays(7), day.minusDays(1), day.minusDays(2), 0);

        assertSkipped();
    }

    @Test
    void skipsCycleThatHasNotOpened() {
        var day = today();
        outbox(day.plusDays(1), day.plusDays(7), day.minusDays(1), 0);

        assertSkipped();
    }

    @Test
    void skipsEmployeeWhoCompletedAnOpenCycleAfterEnqueue() {
        var day = today();
        outbox(day.minusDays(1), day.plusDays(1), day.minusDays(1), 0);
        db.sql("INSERT INTO assessment_cycle_reviews VALUES (10, 1)").update();

        assertSkipped();
    }

    @Test
    void skipsAnOldPendingRetryWhenWorkerResumesAfterCycleCloses() {
        var day = today();
        outbox(day.minusDays(20), day.minusDays(5), day.minusDays(10), 1);

        assertSkipped();
        assertEquals(2, db.sql("SELECT attempts FROM notification_outbox").query(Integer.class).single());
    }

    @Test
    void keepsAnOpenCycleReminderPendingAfterTransientMailFailure() {
        var day = today();
        outbox(day, day.plusDays(1), day.minusDays(1), 0);
        doThrow(new MailSendException(java.util.Map.of(new SimpleMailMessage(), new java.net.ConnectException("QA timeout"))))
                .when(sender).send(any(SimpleMailMessage.class));

        worker.process();

        assertEquals("PENDING", status());
        assertEquals(1, db.sql("""
                SELECT COUNT(*) FROM notification_outbox
                WHERE processed_at IS NULL AND lease_until IS NULL AND available_at > CURRENT_TIMESTAMP(6)
                """).query(Integer.class).single());
        assertEquals("SMTP_CONNECT",
                db.sql("SELECT error_code FROM notification_delivery_errors").query(String.class).single());
    }


    @Test
    void uncertainSmtpResultIsNotRetried() {
        var day = today();
        outbox(day, day.plusDays(1), day.minusDays(1), 0);
        doThrow(new MailSendException("QA uncertain response")).when(sender).send(any(SimpleMailMessage.class));

        worker.process();
        worker.process();

        verify(sender).send(any(SimpleMailMessage.class));
        assertEquals("UNKNOWN", status());
    }

    private void outbox(LocalDate starts, LocalDate ends, LocalDate due, int attempts) {
        db.sql("INSERT INTO assessment_cycles VALUES (10, :starts, :ends)").param("starts", starts)
                .param("ends", ends).update();
        db.sql("""
                INSERT INTO notification_outbox (id, kind, recipient_id, employee_id, subject_id, status, attempts, available_at)
                VALUES (100, 'CYCLE_REMINDER', 1, 1, 10, 'PENDING', :attempts, :due)
                """).param("attempts", attempts).param("due", due.atStartOfDay()).update();
    }

    private void assertSkipped() {
        worker.process();
        worker.process();

        verifyNoInteractions(sender);
        assertEquals("SKIPPED", status());
        assertEquals("NO_ELIGIBLE_ADDRESS",
                db.sql("SELECT error_code FROM notification_delivery_errors").query(String.class).single());
    }

    private String status() {
        return db.sql("SELECT status FROM notification_outbox").query(String.class).single();
    }
}
