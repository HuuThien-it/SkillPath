# Tiến độ triển khai MVP

| FR/AC | Hiện có | Còn thiếu | Kiểm thử | Ưu tiên |
|---|---|---|---|---|
| FR-02/07, AC-12 | Phân công trực tiếp, giới hạn danh sách và thao tác duyệt | Xác nhận đồng thời trên MySQL QA, mô hình phòng ban đầy đủ | Test Manager cũ bị từ chối sau đổi phân công | 1 |
| FR-10, AC-08 | Hồ sơ kỹ năng đã xác nhận | CRUD khung năng lực, API và UI Skill Gap | Chưa chạy | 2 |
| FR-11, AC-09 | — | Roadmap và tiến độ dựa trên Skill Gap | Chưa chạy | 3 |
| FR-06, AC-03/04 | Liên kết minh chứng | Upload và tải file có kiểm tra quyền | Chưa chạy | 4 |
| FR-15/14/12 | Danh mục kỹ năng | Dashboard, tìm kiếm và gợi ý theo dữ liệu thật | Chưa chạy | 5 |
| FR-09, AC-14 | Lịch sử duyệt và khóa tài khoản | Audit trước/sau đầy đủ, gửi lại yêu cầu | Chưa chạy | 6 |
| AI/RAG | — | Chờ nghiệp vụ cốt lõi | Chưa chạy | Sau MVP |

Phạm vi Manager của MVP dùng bảng phân công trực tiếp. Khi ghi quyết định, backend đọc và giữ khóa trên hàng phân công hiện tại đến hết giao dịch. Admin khóa hàng Employee để hai thao tác tạo phân công ban đầu không chạy đồng thời.
