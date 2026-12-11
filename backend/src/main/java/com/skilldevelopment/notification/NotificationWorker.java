package com.skilldevelopment.notification;

import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@EnableScheduling
@ConditionalOnProperty(name = "app.notifications.enabled", havingValue = "true")
class NotificationWorker {
    private static final int MAX_ATTEMPTS = 4;
    private final NotificationDelivery delivery;
    private final JavaMailSender sender;
    private final String from;

    NotificationWorker(NotificationDelivery delivery, JavaMailSender sender, @Value("${MAIL_USERNAME:}") String from) {
        this.delivery = delivery;
        this.sender = sender;
        this.from = from.strip();
    }

    @Scheduled(fixedDelay = 5000)
    public void process() {
        delivery.expireLeases();
        if (from.isBlank()) return;
        for (int i = 0; i < 20; i++) {
            var job = delivery.claim();
            if (job == null) return;
            send(job);
        }
    }

    private void send(NotificationDelivery.Job job) {
        String address = delivery.address(job);
        if (address == null) {
            delivery.finish(job, "SKIPPED", "NO_ELIGIBLE_ADDRESS", 0);
            return;
        }
        try {
            var parsed = new InternetAddress(address, true);
            parsed.validate();
            if (!address.equals(parsed.getAddress()) || parsed.isGroup()) throw new AddressException();
        } catch (AddressException ignored) {
            delivery.finish(job, "SKIPPED", "INVALID_ADDRESS", 0);
            return;
        }
        var mail = new SimpleMailMessage();
        mail.setFrom(from);
        mail.setTo(address);
        mail.setSubject("SkillPath | " + job.kind().message);
        mail.setText(job.kind().message + " (mã " + job.subject() + ").\n"
                + "Vui lòng đăng nhập SkillPath để xem chi tiết.");
        try {
            sender.send(mail);
        } catch (MailException ignored) {
            boolean retry = job.attempt() < MAX_ATTEMPTS;
            delivery.finish(job, retry ? "PENDING" : "FAILED", "SMTP_ERROR",
                    retry ? 15 << (job.attempt() - 1) : 0);
            return;
        }
        delivery.finish(job, "SENT", null, 0);
    }
}
