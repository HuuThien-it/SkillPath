package com.skilldevelopment.notification;

import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "app.messaging.enabled", havingValue = "true")
class ChannelDeliveries {
    static final int MAX_PUBLISH = 6;
    static final int MAX_DELIVERY = 4;
    static final String LIVE_STATES = "'PUBLISHING','PUBLISHED'";
    enum Channel { INAPP, EMAIL }
    record Dispatch(long id, String kind, int publishAttempts, String token) {}
    record MailClaim(long notificationId, int deliveryAttempts) {}

    private final JdbcClient db;

    ChannelDeliveries(JdbcClient db) { this.db = db; }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void adoptLegacyEmail() {
        var rows = db.sql("""
                SELECT id FROM notification_outbox WHERE transport='LEGACY' AND status='PENDING'
                ORDER BY available_at,id LIMIT 50 FOR UPDATE SKIP LOCKED
                """).query(Long.class).list();
        for (long id : rows) {
            db.sql("""
                    INSERT INTO notification_channel_delivery(notification_id,channel,delivery_attempts,available_at,state)
                    SELECT id,'EMAIL',attempts,available_at,CASE WHEN attempts<:max THEN 'PENDING' ELSE 'FAILED' END
                    FROM notification_outbox WHERE id=:id
                    ON DUPLICATE KEY UPDATE id=notification_channel_delivery.id
                    """).param("id", id).param("max", MAX_DELIVERY).update();
            db.sql("UPDATE notification_outbox SET transport='BROKER',status='MIGRATED' WHERE id=:id")
                    .param("id", id).update();
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void stage(Channel channel) {
        db.sql("""
                INSERT INTO notification_channel_delivery(notification_id,channel)
                SELECT n.id,:channel FROM notification_outbox n
                WHERE n.transport='BROKER' AND n.status='PENDING'
                  AND (:channel='INAPP' OR n.kind NOT IN ('ORG_MANAGER_CHANGED','ORG_MANAGER_RESPONSIBILITY','ORG_DEPARTMENT_CHANGED',
                                                         'SECURITY_SESSIONS_REVOKED','STAFF_SHORTLIST'))
                  AND NOT EXISTS (
                    SELECT 1 FROM notification_channel_delivery d WHERE d.notification_id=n.id AND d.channel=:channel)
                ORDER BY n.id LIMIT 100
                ON DUPLICATE KEY UPDATE id=notification_channel_delivery.id
                """).param("channel", channel.name()).update();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Dispatch claim(Channel channel) {
        var dispatch = db.sql("""
                SELECT d.id,n.kind,d.publish_attempts FROM notification_channel_delivery d
                JOIN notification_outbox n ON n.id=d.notification_id
                WHERE d.channel=:channel AND d.state='PENDING' AND d.available_at<=CURRENT_TIMESTAMP(6)
                ORDER BY d.available_at,d.id LIMIT 1 FOR UPDATE OF d SKIP LOCKED
                """).param("channel", channel.name())
                .query((rs, row) -> new Dispatch(rs.getLong("id"), rs.getString("kind"),
                        rs.getInt("publish_attempts") + 1, UUID.randomUUID().toString())).optional().orElse(null);
        if (dispatch != null) {
            db.sql("""
                    UPDATE notification_channel_delivery SET state='PUBLISHING',dispatch_token=:token,publish_attempts=:attempt,
                    lease_until=TIMESTAMPADD(SECOND,45,CURRENT_TIMESTAMP(6)) WHERE id=:id
                    """).param("id", dispatch.id()).param("token", dispatch.token()).param("attempt", dispatch.publishAttempts())
                    .update();
        }
        return dispatch;
    }

    void confirm(Dispatch dispatch, String errorCode) {
        String state = errorCode == null ? "PUBLISHED" : dispatch.publishAttempts() >= MAX_PUBLISH ? "FAILED" : "PENDING";
        db.sql("""
                UPDATE notification_channel_delivery SET state=:next,error_code=:error,
                available_at=TIMESTAMPADD(SECOND,:delay,CURRENT_TIMESTAMP(6)),
                lease_until=CASE WHEN :next='PUBLISHED' THEN TIMESTAMPADD(MINUTE,30,CURRENT_TIMESTAMP(6)) END,
                finished_at=CASE WHEN :next='FAILED' THEN CURRENT_TIMESTAMP(6) END
                WHERE id=:id AND dispatch_token=:token AND state='PUBLISHING' AND lease_until>CURRENT_TIMESTAMP(6)
                """).param("next", state).param("error", errorCode).param("id", dispatch.id())
                .param("token", dispatch.token()).param("delay", backoff(dispatch.publishAttempts())).update();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void expire() {
        List<Long> ids = db.sql("""
                SELECT id FROM notification_channel_delivery
                WHERE state IN ('PUBLISHING','PUBLISHED','PROCESSING') AND lease_until<=CURRENT_TIMESTAMP(6)
                ORDER BY lease_until,id LIMIT 100 FOR UPDATE SKIP LOCKED
                """).query(Long.class).list();
        for (long id : ids) {
            db.sql("""
                    UPDATE notification_channel_delivery
                    SET error_code=CASE WHEN state='PROCESSING' THEN 'SMTP_LEASE_EXPIRED' ELSE 'PUBLISH_LEASE_EXPIRED' END,
                    finished_at=CASE WHEN state='PROCESSING' OR publish_attempts>=:max THEN CURRENT_TIMESTAMP(6) END,
                    state=CASE WHEN state='PROCESSING' THEN 'UNKNOWN' WHEN publish_attempts>=:max THEN 'FAILED'
                               ELSE 'PENDING' END,
                    dispatch_token=NULL,lease_until=NULL,available_at=TIMESTAMPADD(SECOND,15,CURRENT_TIMESTAMP(6))
                    WHERE id=:id
                    """).param("id", id).param("max", MAX_PUBLISH).update();
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deliverInApp(long delivery, String token, NotificationRecipients recipients) {
        if (!start(delivery, token, Channel.INAPP)) return;
        long notification = db.sql("SELECT notification_id FROM notification_channel_delivery WHERE id=:id")
                .param("id", delivery).query(Long.class).single();
        var target = recipients.find(notification);
        if (target == null) {
            finish(delivery, token, "SKIPPED", "INELIGIBLE_RECIPIENT", 0);
            return;
        }
        db.sql("""
                INSERT INTO in_app_notifications(notification_id,recipient_id) VALUES (:notification,:recipient)
                ON DUPLICATE KEY UPDATE id=in_app_notifications.id
                """).param("notification", notification).param("recipient", target.recipientId()).update();
        finish(delivery, token, "DONE", null, 0);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public MailClaim claimMail(long delivery, String token) {
        if (!start(delivery, token, Channel.EMAIL)) return null;
        return db.sql("SELECT notification_id,delivery_attempts FROM notification_channel_delivery WHERE id=:id")
                .param("id", delivery).query(MailClaim.class).single();
    }

    private boolean start(long delivery, String token, Channel channel) {
        return db.sql("""
                UPDATE notification_channel_delivery SET state='PROCESSING',delivery_attempts=delivery_attempts+1,
                lease_until=TIMESTAMPADD(SECOND,90,CURRENT_TIMESTAMP(6)) WHERE id=:id AND channel=:channel
                    AND dispatch_token=:token AND lease_until>CURRENT_TIMESTAMP(6) AND state IN (
                """ + LIVE_STATES + ")").param("id", delivery).param("channel", channel.name())
                .param("token", token).update() == 1;
    }

    void finish(long delivery, String token, String state, String error, int delay) {
        db.sql("""
                UPDATE notification_channel_delivery SET state=:next,error_code=:error,
                    publish_attempts=CASE WHEN :next='PENDING' THEN 0 ELSE publish_attempts END,
                    available_at=TIMESTAMPADD(SECOND,:delay,CURRENT_TIMESTAMP(6)),lease_until=NULL,
                    finished_at=CASE WHEN :next<>'PENDING' THEN CURRENT_TIMESTAMP(6) END
                WHERE id=:id AND dispatch_token=:token AND state='PROCESSING' AND lease_until>CURRENT_TIMESTAMP(6)
                """).param("id", delivery).param("token", token).param("next", state)
                .param("error", error).param("delay", delay).update();
    }

    static int backoff(int attempt) { return 15 << Math.min(6, Math.max(0, attempt - 1)); }
}
