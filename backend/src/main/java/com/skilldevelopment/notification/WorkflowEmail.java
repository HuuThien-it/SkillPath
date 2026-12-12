package com.skilldevelopment.notification;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import java.net.ConnectException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.eclipse.angus.mail.smtp.SMTPAddressFailedException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
@ConditionalOnProperty(name = "app.messaging.enabled", havingValue = "true")
class WorkflowEmail {
    record Outcome(String state, String code) {}

    private final JavaMailSender sender;
    private final String from;
    private final String base;
    private final WorkflowEmailAddressPolicy addresses;

    WorkflowEmail(JavaMailSender sender, @Value("${MAIL_USERNAME:}") String from,
                  @Value("${app.messaging.base-url:}") String base, WorkflowEmailAddressPolicy addresses) {
        this.sender = sender;
        this.from = from.strip();
        this.base = base.strip();
        this.addresses = addresses;
    }

    Outcome send(NotificationRecipients.Recipient target) {
        if (target == null) return new Outcome("SKIPPED", "INELIGIBLE_RECIPIENT");
        String email = target.email();
        if (email == null || target.username().toLowerCase(Locale.ROOT).startsWith("spdemo_") || isDemo(email)) {
            return new Outcome("SKIPPED", "INELIGIBLE_ADDRESS");
        }
        if (!addresses.permits(email)) return new Outcome("SKIPPED", "OUTSIDE_WORKFLOW_ALLOWLIST");
        try {
            var address = new InternetAddress(email, true);
            address.validate();
            if (address.isGroup() || !email.equals(address.getAddress())) return new Outcome("SKIPPED", "INVALID_ADDRESS");
            if (from.isEmpty() || !validBase()) return new Outcome("FAILED", "EMAIL_NOT_CONFIGURED");
            String title = target.kind().message;
            String url = base.replaceFirst("/+$", "") + "/notifications";
            String plain = "SkillPath | Talent Intelligence Platform\n\nXin chào " + target.fullName() + ",\n\n"
                    + title + ".\nĐăng nhập SkillPath để xem: " + url + "\n\nĐây là email tự động.";
            String html = """
                    <!doctype html><html lang="vi"><body style="background:#f5f0ff;color:#261541;font:16px Arial,sans-serif">
                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0"><tr><td align="center">
                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="24" style="max-width:600px;background:#fff">
                      <tr><td style="background:#4c1d95;color:#fff"><strong>SkillPath</strong><br>Talent Intelligence Platform</td></tr>
                      <tr><td><h1 style="font-size:24px">%s</h1><p>Xin chào %s,</p>
                      <p>%s. Đăng nhập để xem thông tin và các thao tác có trong quyền của bạn.</p>
                      <a href="%s" style="display:inline-block;padding:12px 18px;background:#5b21b6;color:#fff;text-decoration:none">
                      Mở SkillPath</a></td></tr>
                      <tr><td style="background:#f5f0ff">Đây là email tự động từ SkillPath.</td></tr>
                    </table></td></tr></table></body></html>
                    """.formatted(HtmlUtils.htmlEscape(title), HtmlUtils.htmlEscape(target.fullName()),
                            HtmlUtils.htmlEscape(title), HtmlUtils.htmlEscape(url));
            var message = sender.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(address);
            helper.setSubject("SkillPath | " + title);
            helper.setText(plain, html);
            sender.send(message);
            return new Outcome("DONE", null);
        } catch (AddressException invalid) {
            return new Outcome("SKIPPED", "INVALID_ADDRESS");
        } catch (MessagingException invalidTemplate) {
            return new Outcome("FAILED", "EMAIL_TEMPLATE_ERROR");
        } catch (MailAuthenticationException rejected) {
            return new Outcome("FAILED", "SMTP_AUTH");
        } catch (MailException failure) {
            return classify(failure);
        }
    }

    static boolean isDemo(String email) {
        String normalized = email.toLowerCase(Locale.ROOT);
        return normalized.startsWith("spdemo_") || normalized.endsWith(".invalid") || normalized.endsWith(".example")
                || normalized.endsWith(".test") || normalized.endsWith("@example.com")
                || normalized.endsWith("@example.net") || normalized.endsWith("@example.org");
    }

    static Outcome classify(MailException failure) {
        if (failure instanceof MailSendException sendFailure) {
            for (Exception messageFailure : sendFailure.getMessageExceptions()) {
                for (Throwable cause = messageFailure; cause != null; cause = cause.getCause()) {
                    if (cause instanceof ConnectException) return new Outcome("PENDING", "SMTP_CONNECT");
                    if (cause instanceof SMTPAddressFailedException rejected) {
                        return rejected.getReturnCode() < 500 ? new Outcome("PENDING", "SMTP_TEMPORARY")
                                : new Outcome("FAILED", "SMTP_REJECTED");
                    }
                }
            }
        }
        return new Outcome("UNKNOWN", "SMTP_UNCERTAIN");
    }

    private boolean validBase() {
        try {
            URI uri = URI.create(base);
            return uri.getHost() != null && uri.getUserInfo() == null && uri.getRawQuery() == null
                    && uri.getRawFragment() == null && ("https".equalsIgnoreCase(uri.getScheme())
                    || ("http".equalsIgnoreCase(uri.getScheme())
                        && ("localhost".equals(uri.getHost()) || "127.0.0.1".equals(uri.getHost()))));
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }
}
