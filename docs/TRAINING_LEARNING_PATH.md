# V3.4.2A — Learning Path và Manager review

Đây là bản mở rộng V3.4.1 chưa merge. Migration 32 tạo `training_learning_tasks` và `training_task_history`; không sửa 01–31, không tạo dữ liệu học tập giả. Dữ liệu cũ chưa có tasks vẫn được đọc. Lượt cũ chưa kết thúc chỉ có thể hủy (có lý do), sau đó phân công lại theo lộ trình mới. Các lượt đã kết thúc giữ nguyên tiến độ tự khai và lịch sử, không được coi là minh chứng mới.

## Quy tắc
- HR hoặc Manager phân công khóa học đang hoạt động; Manager chỉ chọn nhân viên thuộc `manager_employee_scope`. Nhân viên cần có Manager còn hiệu lực. HR giám sát, phân công và hủy; Manager trực tiếp là người đánh giá từng nhiệm vụ và xác nhận hoàn thành. ADMIN chỉ đọc tổng hợp.
- Người phân công định nghĩa 2–12 nhiệm vụ có tên duy nhất, yêu cầu đầu ra cụ thể. Lộ trình lưu snapshot riêng theo lượt học. Chưa có danh mục mẫu nhiệm vụ dùng lại.
- Employee chỉ nộp kết quả của mình, 20–2000 ký tự, kèm liên kết HTTPS tùy chọn. Không tự nhập %; API progress cũ trả 409 cho lượt thuộc quyền. Không tự tải nội dung URL ở backend. Link không phải chứng chỉ xác thực; Manager phải đọc và kiểm tra sản phẩm.
- Trạng thái nhiệm vụ PENDING → SUBMITTED → ACCEPTED hoặc RETURNED → SUBMITTED. Chỉ Manager trực tiếp được chấp nhận/trả lại, bắt buộc lý do khi trả. Tiến độ = floor(100 × số ACCEPTED / tổng số nhiệm vụ). Nộp báo cáo chưa làm tăng %. Mọi task transition tăng version của enrollment, lưu lịch sử tổng quát và lịch sử riêng có nội dung báo cáo/URL/nhận xét.
- Khi tất cả nhiệm vụ ACCEPTED, Employee gửi yêu cầu hoàn thành; Manager xác nhận. Manager có thể trả lại lượt đang chờ bằng cách chọn một nhiệm vụ cần bổ sung, ghi lý do; nhiệm vụ đó trở về RETURNED và tiến độ giảm tương ứng. Hoàn thành đào tạo không cập nhật employee_skills. HR vẫn xác nhận cấp độ kỹ năng qua workflow cũ.
- Mutations READ_COMMITTED, khóa account theo thứ tự ID, recheck scope sau khóa, khóa enrollment rồi task. Optimistic version chung chống ghi đè. Cần QA với MySQL thực tế, gồm đổi Manager, khóa tài khoản, tắt phòng ban và thao tác song song. Không tuyên bố đã nghiệm thu những race này.

## API thay đổi trong branch chưa phát hành
- POST /api/training/enrollments: thêm `tasks: [{title,objective}, ...]` bắt buộc 2–12, HR hoặc MANAGER.
- GET /api/training/options/employees, /options/courses: HR/MANAGER; employees có scope và Manager còn hiệu lực.
- GET /api/training/enrollments/{id}/tasks: `{items,version,enrollmentStatus}`.
- GET /api/training/enrollments/{id}/tasks/{taskId}/history?page=0: lịch sử 50 dòng/trang, quyền đọc theo enrollment.
- PUT /api/training/enrollments/{id}/tasks/{taskId}/result: `{version,result,evidenceUrl}`; Employee sở hữu.
- POST /api/training/enrollments/{id}/tasks/{taskId}/review: `{version,accepted,reason}`; Manager hiện hành.
- POST /api/training/enrollments/{id}/submit: Employee, tất cả task được chấp nhận.
- POST /api/training/enrollments/{id}/confirm: Manager hiện hành, không phải HR.
- POST /api/training/enrollments/{id}/return: Manager hiện hành, `{version,reason,taskId}`.
- POST /api/training/enrollments/{id}/cancel: HR hoặc Manager trong scope, reason bắt buộc.

## Chưa triển khai
Outbox/RabbitMQ Training, Work Center, nhắc hạn, upload file riêng, program/catalog task templates, self-enrollment. Không dùng lại HTTP QA của V3.4.1 vì contract đã thay đổi. Cần kiểm thử V3.4.2 mới. Không áp dụng migration chính trước nghiệm thu.
