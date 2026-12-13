# Checklist bảo toàn UI V3.3.1

Baseline được chốt từ PR #18 trên `main`, HEAD `0a0917f`, chứa `1c76da0` và migration 29.

| Nhóm | Tiêu chí đối chiếu | Bằng chứng |
| --- | --- | --- |
| Routes và quyền | 38 route, cùng guard, redirect và truy cập theo role. | Kiểm kê tĩnh, browser route smoke, các ca quyền API. |
| API | Đủ 138 mapping cũ và 4 mapping avatar. | Kiểm kê phương thức, đường dẫn, handler và annotation. |
| Thao tác Angular | Đủ 281 binding cũ và 7 binding mới. | So khớp nguồn, sự kiện và biểu thức ngoài thay đổi số dòng. |
| ADMIN | Onboarding, phòng ban/thành viên, tài khoản, phiên, audit và Dashboard tổng hợp. | Maven, API Onboarding và Edge. |
| HR, MANAGER | Directory cùng scope, lọc trước COUNT, xét duyệt, nhu cầu đào tạo, chu kỳ, Matrix và Staffing. | API theo nghiệp vụ, thumbnail scope, Edge. |
| EMPLOYEE | Hồ sơ, email, upload minh chứng, gửi kỹ năng, tiến độ Roadmap, Gap và gợi ý theo FR-13. | Maven, các suite Core/Gap/Roadmap/Evidence, Edge. |
| Advanced Matching | Công thức weighted-v1, kỹ năng bắt buộc/ưu tiên, availability, so sánh 2–4 người, đề xuất, workload, `policyVersion`, phân công và snapshot. | Test công thức, suite API V3.3 và thao tác Edge. |
| Avatar | Hợp lệ, giả MIME, ảnh hỏng, giới hạn byte/pixel, preview/thay/xóa, scope, session, concurrent update, persistence. | AvatarImageTest, avatar API, Edge và restart API. |
| Work/Notification | Unread, đọc mục/tất cả, deep links, tác vụ độc lập, outbox, RabbitMQ, recipient scope, idempotency. | Maven transport/delivery, API V3.3 và tương tác Edge. |
| Responsive và accessibility | 1920/1440/1024/768/360, focus, Escape, nhãn, cuộn vùng bảng và không tràn cấp tài liệu. | Edge theo kích thước trong JSON bằng chứng. |

Sử dụng status thực tế trong [TEST_REPORT.md](TEST_REPORT.md). Ảnh chụp trước/sau và dữ liệu QA lưu ngoài Git. Danh sách tệp và kết quả static inventory được đối chiếu với `git diff` trên worktree.
