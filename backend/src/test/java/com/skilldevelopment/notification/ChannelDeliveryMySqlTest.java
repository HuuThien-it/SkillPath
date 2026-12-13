package com.skilldevelopment.notification;

import static com.skilldevelopment.notification.ChannelDeliveries.Channel.*;
import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

@EnabledIfEnvironmentVariable(named = "SKILLPATH_MESSAGING_QA_SCHEMA", matches = "skillpath_v(321|33)_fresh_qa_[0-9]+")
class ChannelDeliveryMySqlTest {
    @Test
    void fencesExpiredPublisherAndDeduplicatesAfterConsumerCommit() throws Exception {
        String schema = System.getenv("SKILLPATH_MESSAGING_QA_SCHEMA");
        String port = System.getenv().getOrDefault("SKILLPATH_QA_MYSQL_PORT", "3306");
        String url = "jdbc:mysql://127.0.0.1:" + port + "/" + schema + "?characterEncoding=UTF-8";
        try (var connection = DriverManager.getConnection(url, System.getenv("DB_USERNAME"), System.getenv("DB_PASSWORD"))) {
            connection.setAutoCommit(false);
            try {
                var db = JdbcClient.create(new SingleConnectionDataSource(connection, true));
                var store = new ChannelDeliveries(db);
                var recipients = new NotificationRecipients(db);
                String username = "mailqa_" + UUID.randomUUID().toString().substring(0, 8);
                db.sql("INSERT INTO user_accounts(username,password_hash,full_name,role) VALUES (:username,'unused','QA','EMPLOYEE')")
                        .param("username", username).update();
                long userId = db.sql("SELECT id FROM user_accounts WHERE username=:username").param("username", username)
                        .query(Long.class).single();
                var outbox = new NotificationOutbox(db, true);
                outbox.accountEvent(NotificationOutbox.Kind.ORG_MANAGER_CHANGED, userId, "qa");
                outbox.accountEvent(NotificationOutbox.Kind.ORG_MANAGER_CHANGED, userId, "qa");
                long event = db.sql("SELECT id FROM notification_outbox WHERE recipient_id=:id").param("id", userId)
                        .query(Long.class).single();

                assertThat(new NotificationDelivery(db).claim()).isNull();
                store.stage(INAPP);
                store.stage(EMAIL);
                var first = store.claim(INAPP);
                assertThat(first).isNotNull();
                assertThat(store.claim(INAPP)).isNull();
                assertThat(store.claim(EMAIL)).isNull();
                forceLeaseExpiry(db, first.id());
                store.expire();
                makeDue(db, first.id());
                var second = store.claim(INAPP);
                assertThat(second.id()).isEqualTo(first.id());
                assertThat(second.token()).isNotEqualTo(first.token());
                store.confirm(first, null);
                assertThat(state(db, second.id())).isEqualTo("PUBLISHING");
                store.deliverInApp(first.id(), first.token(), recipients);
                assertThat(state(db, second.id())).isEqualTo("PUBLISHING");

                // Broker delivered while confirm had not been persisted. Simulate redelivery before ACK.
                store.deliverInApp(second.id(), second.token(), recipients);
                store.confirm(second, null);
                store.deliverInApp(second.id(), second.token(), recipients);
                assertThat(state(db, second.id())).isEqualTo("DONE");
                assertThat(db.sql("SELECT COUNT(*) FROM in_app_notifications WHERE notification_id=:id")
                        .param("id", event).query(Long.class).single()).isEqualTo(1);
                assertThat(db.sql("SELECT delivery_attempts FROM notification_channel_delivery WHERE id=:id")
                        .param("id", second.id()).query(Integer.class).single()).isEqualTo(1);
            } finally {
                connection.rollback();
            }
        }
    }

    private static void forceLeaseExpiry(JdbcClient db, long id) {
        db.sql("UPDATE notification_channel_delivery SET lease_until=CURRENT_TIMESTAMP(6) WHERE id=:id")
                .param("id", id).update();
    }

    private static void makeDue(JdbcClient db, long id) {
        db.sql("UPDATE notification_channel_delivery SET available_at=CURRENT_TIMESTAMP(6) WHERE id=:id")
                .param("id", id).update();
    }

    private static String state(JdbcClient db, long id) {
        return db.sql("SELECT state FROM notification_channel_delivery WHERE id=:id").param("id", id).query(String.class).single();
    }
}
